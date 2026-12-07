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
  /** The live demo's roles (DEMO_VIEWER_ROLE_ID, DEMO_MANAGER_ROLE_ID). */
  demoViewerRoleId: string | null;
  demoManagerRoleId: string | null;
  /** The live demo (DEMO_MODE) and its limits; off in a cloned Pawbook. */
  demo: {
    on: boolean;
    allowSignUp: boolean;
    aiStepsPerDay: number;
    maxFilesPerUser: number;
    maxFileMb: number;
  };
}

export const portalApi = createApi({
  reducerPath: 'portalApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    // The signed-in user's token, for the routes that check who asks
    // (/api/people). The state type is not imported: the store imports this.
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as { auth?: { token?: string | null } }).auth
        ?.token;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['Bootstrap', 'People'],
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
    // The live demo's "Look around" / "Try as manager": the server signs in
    // with the demo login it holds and answers with the session token only.
    demoLogin: builder.mutation<
      { bearerToken: string; userId: string },
      { who: 'viewer' | 'manager' }
    >({
      query: (body) => ({ url: '/demo-login', method: 'POST', body }),
    }),
    // Staff names and owners' offers answers (app/api/people), so no login
    // needs the right to list every user.
    getPeople: builder.query<
      { people: { id: string; name: string; blocksOffers: boolean }[] },
      void
    >({
      query: () => ({ url: '/people', method: 'GET' }),
      providesTags: ['People'],
    }),
  }),
});

export const {
  useGetBootstrapQuery,
  useGetClinicConfigQuery,
  useDemoLoginMutation,
  useGetPeopleQuery,
} = portalApi;
