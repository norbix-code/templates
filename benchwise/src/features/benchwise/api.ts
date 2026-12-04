// Benchwise's own Norbix calls, added to the Norbix SDK slice (`norbixApi`
// from @norbix.ai/react-redux) so they share its cache. Plain lists use the
// library's own hooks (useFindCollectionQuery, see hooks.ts); these are the
// writes and the calls with several steps. Who may do what is decided by
// Norbix (roles and policies), not here.

import { norbixApi } from '@/services/norbix';
import { portalApi } from '@/services/portalApi';
import {
  COLLECTIONS,
  type CollectionName,
  type HrDecision,
  type Project,
} from './types';

const tag = (name: CollectionName) => ({
  type: 'DatabaseCollections' as const,
  id: name,
});

export type ProjectInput = Pick<
  Project,
  | 'name'
  | 'client'
  | 'summary'
  | 'skills'
  | 'start_date'
  | 'duration_weeks'
  | 'people_needed'
>;

export const benchwiseApi = norbixApi.injectEndpoints({
  endpoints: (build) => ({
    /** Hannah's decision on one application. Only a person sets it. */
    setDecision: build.mutation<
      void,
      { id: string; decision: HrDecision; note?: string }
    >({
      query:
        ({ id, decision, note }) =>
        async (norbix) => {
          await norbix.api.database.updateOne({
            collectionName: COLLECTIONS.applications,
            id,
            update: JSON.stringify({
              hr_decision: decision,
              ...(note !== undefined ? { hr_note: note.slice(0, 2000) } : {}),
            }),
          });
        },
      invalidatesTags: [tag(COLLECTIONS.applications)],
    }),

    /** A lead (or Hannah) adds an upcoming project, or changes one. */
    saveProject: build.mutation<
      string,
      { id?: string; project: ProjectInput; lead?: string }
    >({
      query:
        ({ id, project, lead }) =>
        async (norbix) => {
          if (id) {
            await norbix.api.database.updateOne({
              collectionName: COLLECTIONS.projects,
              id,
              update: JSON.stringify(project),
            });
            return id;
          }
          const added = await norbix.api.database.insertOne({
            collectionName: COLLECTIONS.projects,
            document: JSON.stringify({ ...project, lead, stage: 'upcoming' }),
          });
          return (added as { id?: string }).id ?? '';
        },
      invalidatesTags: [tag(COLLECTIONS.projects)],
    }),

    /**
     * The lead's answer on a proposed interview: the same as the one-click
     * link in the email. The run of "CV triage" waits on the key
     * "interview-<application id>"; the workflow then confirms the interview
     * and emails the invitation, or hands the candidate back to Hannah.
     */
    answerInterview: build.mutation<
      void,
      {
        workflowId: string;
        applicationId: string;
        decision: 'approved' | 'rejected';
      }
    >({
      query:
        ({ workflowId, applicationId, decision }) =>
        async (norbix) => {
          await norbix.api.code.resumeCodeWorkflowRunByKey({
            id: workflowId,
            key: `interview-${applicationId}`,
            decision,
          });
          // Give the workflow a moment to write the new state.
          await new Promise((resolve) => setTimeout(resolve, 2500));
        },
      invalidatesTags: [
        tag(COLLECTIONS.interviews),
        tag(COLLECTIONS.applications),
      ],
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        await queryFulfilled.catch(() => undefined);
        dispatch(portalApi.util.invalidateTags(['Lead']));
      },
    }),

    /** A 5-minute link to open a CV (Hannah). */
    cvLink: build.mutation<
      string | null,
      { filesIntegrationId: string; fileId: string }
    >({
      query:
        ({ filesIntegrationId, fileId }) =>
        async (norbix) => {
          const found = await norbix.api.files.getFileById({
            filesIntegrationId,
            id: fileId,
          });
          const path = (found.file as { path?: string } | undefined)?.path;
          if (!path) return null;
          const signed = await norbix.api.files.getSignedUrl({
            filesIntegrationId,
            path,
            expirationSeconds: 300,
          });
          return (signed as { url?: string }).url ?? null;
        },
    }),
  }),
});

export const {
  useSetDecisionMutation,
  useSaveProjectMutation,
  useAnswerInterviewMutation,
  useCvLinkMutation,
} = benchwiseApi;
