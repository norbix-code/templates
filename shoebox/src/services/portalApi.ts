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
 * What GET /api/inbox-config answers: the ids the invoice pages need, from the
 * server's settings (.env). No secret: all three are ids.
 */
export interface InboxConfig {
  /** The storage the files go to (FILES_INTEGRATION_ID). */
  filesIntegrationId: string | null;
  /** The workflow "Invoice inbox": Mia's Approve answers its waiting run (INBOX_WORKFLOW_ID). */
  workflowId: string | null;
  /** The project role "Accountant": a user with it gets Mia's pages (ACCOUNTANT_ROLE_ID). */
  accountantRoleId: string | null;
  /** The live demo's roles (DEMO_VIEWER_ROLE_ID, DEMO_MANAGER_ROLE_ID). */
  demoViewerRoleId: string | null;
  demoManagerRoleId: string | null;
  /** The live demo (DEMO_MODE) and its limits; off in a cloned Shoebox. */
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
    // (/api/client-logins). The state type is not imported: the store imports this.
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as { auth?: { token?: string | null } }).auth
        ?.token;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['Bootstrap', 'ClientLogins'],
  endpoints: (builder) => ({
    // The project id is only the cache key: the backend uses its own
    // PROJECT_ID.
    getBootstrap: builder.query<PortalBootstrap, { projectId: string }>({
      query: () => ({ url: '/bootstrap', method: 'GET' }),
      providesTags: (_result, _error, arg) => [
        { type: 'Bootstrap', id: arg.projectId },
      ],
    }),
    getInboxConfig: builder.query<InboxConfig, void>({
      query: () => ({ url: '/inbox-config', method: 'GET' }),
    }),
    // The live demo's "Look around" / "Try as manager": the server signs in
    // with the demo login it holds and answers with the session token only.
    demoLogin: builder.mutation<
      { bearerToken: string; userId: string },
      { who: 'viewer' | 'manager' }
    >({
      query: (body) => ({ url: '/demo-login', method: 'POST', body }),
    }),
    // The demo manager's Approve / Send back (app/api/decide): the server
    // answers the waiting run, so no demo login may run a workflow itself.
    demoDecide: builder.mutation<
      { ok: true },
      { invoiceId: string; decision: 'approved' | 'rejected' }
    >({
      query: (body) => ({ url: '/decide', method: 'POST', body }),
    }),
    // Whether each of Mia's clients has joined (app/api/client-logins), so no
    // login needs the right to list every user.
    getClientLogins: builder.query<
      { logins: { id: string; status: string | null }[] },
      void
    >({
      query: () => ({ url: '/client-logins', method: 'GET' }),
      providesTags: ['ClientLogins'],
    }),
  }),
});

export const {
  useGetBootstrapQuery,
  useGetInboxConfigQuery,
  useDemoLoginMutation,
  useDemoDecideMutation,
  useGetClientLoginsQuery,
} = portalApi;
