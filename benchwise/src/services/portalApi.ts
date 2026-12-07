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
  /** The live demo (DEMO_MODE on the server); off in a cloned Benchwise. */
  demo?: {
    on: boolean;
    allowSignUp: boolean;
    aiStepsPerDay: number;
    viewerRoleId: string | null;
    managerRoleId: string | null;
  };
}

/** A made-up candidate the live demo's careers page offers instead of an upload. */
export interface DemoSample {
  name: string;
  email: string;
  city: string;
  country: string;
  headline: string;
  file: string;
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
    getCareerProjects: builder.query<
      { projects: PublicProject[]; samples?: DemoSample[] },
      void
    >({
      query: () => ({ url: '/careers', method: 'GET' }),
    }),
    /** The public careers page: send one application (FormData with the CV). */
    sendApplication: builder.mutation<{ ok: boolean }, FormData>({
      query: (body) => ({ url: '/careers', method: 'POST', body }),
    }),
    /** The live demo's two ways in: the server signs in, the browser gets the token. */
    demoLogin: builder.mutation<
      { bearerToken: string; userId: string },
      { who: 'viewer' | 'manager' }
    >({
      query: (body) => ({ url: '/demo-login', method: 'POST', body }),
    }),
    /** HR and the project leads by id (app/api/people), so no login lists every user. */
    getPeople: builder.query<{ people: { id: string; name: string }[] }, void>({
      query: () => ({ url: '/people', method: 'GET' }),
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
  useDemoLoginMutation,
  useGetPeopleQuery,
} = portalApi;
