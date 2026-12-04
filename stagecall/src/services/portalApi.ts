// RTK Query API for the portal's OWN backend routes (same origin, /api/*).
// Distinct from `hub` (/api/proxy/hub → Norbix Hub) and `api`
// (/api/proxy/api → Norbix API): these are the route handlers in app/api.

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { CodeMashHub2 } from '@norbix.ai/ts/types/hub';

/**
 * What GET /api/bootstrap answers: the project's communication structure
 * (channels, groups, tags), read server-side with the service user's key.
 * Null when the read failed.
 */
export interface PortalBootstrap {
  marketingPreferences: CodeMashHub2.NotificationSettingsDto | null;
  warnings: string[];
}

/**
 * What GET /api/stagecall-config answers: ids and links the conference pages
 * need, from the server's settings (.env). No secret.
 */
export interface StagecallConfig {
  /** The storage the slides go to (FILES_INTEGRATION_ID). */
  filesIntegrationId: string | null;
  /** The workflow "Proposal review": the organiser's decision answers its waiting run. */
  reviewWorkflowId: string | null;
  /** The project roles, by id (a user's roles come as ids). */
  organiserRoleId: string | null;
  speakerRoleId: string | null;
  /** The Stripe test-mode Payment Link of the ticket; null until Stripe is set up. */
  ticketPaymentLink: string | null;
  /** The test endpoint the ticket webhook goes to (shown as the volunteers' chat). */
  volunteerChatUrl: string | null;
}

export const portalApi = createApi({
  reducerPath: 'portalApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['Bootstrap'],
  endpoints: (builder) => ({
    // The project id is only the cache key: the backend uses its own
    // PROJECT_ID.
    getBootstrap: builder.query<PortalBootstrap, { projectId: string }>({
      query: () => ({ url: '/bootstrap', method: 'GET' }),
      providesTags: (_result, _error, arg) => [
        { type: 'Bootstrap', id: arg.projectId },
      ],
    }),
    getStagecallConfig: builder.query<StagecallConfig, void>({
      query: () => ({ url: '/stagecall-config', method: 'GET' }),
    }),
  }),
});

export const { useGetBootstrapQuery, useGetStagecallConfigQuery } = portalApi;
