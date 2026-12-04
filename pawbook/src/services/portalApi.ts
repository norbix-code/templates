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
 * What GET /api/clinic-config answers: the ids the clinic pages need, from the
 * server's settings (.env). No secret: all of them are ids.
 */
export interface ClinicConfig {
  /** The storage the pet records go to (FILES_INTEGRATION_ID). */
  filesIntegrationId: string | null;
  /** The SMS integration offers go through (SMS_INTEGRATION_ID). */
  smsIntegrationId: string | null;
  /** The SMS template "New in the clinic" (OFFER_SMS_TEMPLATE_ID). */
  offerTemplateId: string | null;
  /** The project role "Reception" (RECEPTION_ROLE_ID). */
  receptionRoleId: string | null;
  /** The project role "Vet" (VET_ROLE_ID). */
  vetRoleId: string | null;
  /** The project role "Pet owner" (OWNER_ROLE_ID): every owner's Norbix person. */
  ownerRoleId: string | null;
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
    getClinicConfig: builder.query<ClinicConfig, void>({
      query: () => ({ url: '/clinic-config', method: 'GET' }),
    }),
  }),
});

export const { useGetBootstrapQuery, useGetClinicConfigQuery } = portalApi;
