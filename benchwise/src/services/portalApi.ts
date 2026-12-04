// RTK Query API for the portal's OWN backend routes (same origin, /api/*).
// Distinct from `hub` (/api/proxy/hub → Norbix Hub) and `api`
// (/api/proxy/api → Norbix API): these are the route handlers in app/api.

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { CodeMashHub2 } from '@norbix.ai/ts/types/hub';
import type {
  Application,
  Interview,
  Project,
  PublicProject,
} from '@/features/benchwise/types';

/**
 * What GET /api/bootstrap answers: the project's communication structure
 * (channels, groups, tags), read server-side with the service user's key.
 * Null when the read failed.
 */
export interface PortalBootstrap {
  marketingPreferences: CodeMashHub2.NotificationSettingsDto | null;
  warnings: string[];
}

/** What GET /api/benchwise-config answers: ids from the server's .env. */
export interface BenchwiseConfig {
  filesIntegrationId: string | null;
  triageWorkflowId: string | null;
  hrRoleId: string | null;
  leadRoleId: string | null;
}

/** What GET /api/lead/candidates answers for the signed-in lead. */
export interface LeadView {
  projects: Project[];
  applications: Application[];
  interviews: Interview[];
}

export const portalApi = createApi({
  reducerPath: 'portalApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    // The /api/lead routes check who is asking with the user's own token.
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as { auth?: { token?: string | null } }).auth
        ?.token;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['Bootstrap', 'Lead'],
  endpoints: (builder) => ({
    // The project id is only the cache key: the backend uses its own
    // PROJECT_ID.
    getBootstrap: builder.query<PortalBootstrap, { projectId: string }>({
      query: () => ({ url: '/bootstrap', method: 'GET' }),
      providesTags: (_result, _error, arg) => [
        { type: 'Bootstrap', id: arg.projectId },
      ],
    }),
    getBenchwiseConfig: builder.query<BenchwiseConfig, void>({
      query: () => ({ url: '/benchwise-config', method: 'GET' }),
    }),
    /** The public careers page: the upcoming projects. */
    getCareerProjects: builder.query<{ projects: PublicProject[] }, void>({
      query: () => ({ url: '/careers', method: 'GET' }),
    }),
    /** The public careers page: send one application (FormData with the CV). */
    sendApplication: builder.mutation<{ ok: boolean }, FormData>({
      query: (body) => ({ url: '/careers', method: 'POST', body }),
    }),
    getLeadView: builder.query<LeadView, void>({
      query: () => ({ url: '/lead/candidates', method: 'GET' }),
      providesTags: ['Lead'],
    }),
    getLeadCvLink: builder.mutation<{ url: string | null }, string>({
      query: (applicationId) => ({
        url: `/lead/candidates?cv=${encodeURIComponent(applicationId)}`,
        method: 'GET',
      }),
    }),
  }),
});

export const {
  useGetBootstrapQuery,
  useGetBenchwiseConfigQuery,
  useGetCareerProjectsQuery,
  useSendApplicationMutation,
  useGetLeadViewQuery,
  useGetLeadCvLinkMutation,
} = portalApi;
