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
 * What GET /api/board-config answers: the ids the board pages need, from the
 * server's settings (.env). No secret: all three are ids.
 */
export interface BoardConfig {
  /** The storage the card photos go to (FILES_INTEGRATION_ID). */
  filesIntegrationId: string | null;
  /** The project role "Owner": a user with it gets the whole board (OWNER_ROLE_ID). */
  ownerRoleId: string | null;
  /** The project role "Mechanic": the people a card can be given to (MECHANIC_ROLE_ID). */
  mechanicRoleId: string | null;
  /** The live demo's roles (DEMO_VIEWER_ROLE_ID, DEMO_MANAGER_ROLE_ID). */
  demoViewerRoleId: string | null;
  demoManagerRoleId: string | null;
  /** The live demo (DEMO_MODE) and its limits; off in a cloned Restora. */
  demo: {
    on: boolean;
    allowSignUp: boolean;
    aiStepsPerDay: number;
    maxFilesPerUser: number;
    maxFileMb: number;
  };
}

/** A person a card can be given to (GET /api/people). */
export interface Person {
  id: string;
  name: string;
}

export const portalApi = createApi({
  reducerPath: 'portalApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    // The signed-in user's token goes along, for the routes that check who is
    // asking (/api/people). The state type is not imported: the store imports this.
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as { auth?: { token?: string | null } }).auth
        ?.token;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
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
    getBoardConfig: builder.query<BoardConfig, void>({
      query: () => ({ url: '/board-config', method: 'GET' }),
    }),
    // The live demo's "Look around" / "Try as manager": the server signs in
    // with the demo login it holds and answers with the session token only.
    // The mechanics' names (app/api/people), so no login needs the right to
    // list every user.
    getPeople: builder.query<{ people: Person[] }, void>({
      query: () => ({ url: '/people', method: 'GET' }),
    }),
    demoLogin: builder.mutation<
      { bearerToken: string; userId: string },
      { who: 'viewer' | 'manager' }
    >({
      query: (body) => ({ url: '/demo-login', method: 'POST', body }),
    }),
  }),
});

export const {
  useGetBootstrapQuery,
  useGetBoardConfigQuery,
  useDemoLoginMutation,
  useGetPeopleQuery,
} = portalApi;
