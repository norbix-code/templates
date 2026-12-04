// What a page needs, in one line. Reads use the library's own hooks; Norbix
// decides what a user may read (Hannah: everything; a lead: the projects,
// and their matched candidates through /api/lead/candidates).

import { useMemo } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import {
  useFindCollectionQuery,
  useGetUserQuery,
  useGetUsersQuery,
} from '@/services/norbix';
import { useGetBenchwiseConfigQuery } from '@/services/portalApi';
import { byFitThenNewest, isOnItsWay } from './text';
import {
  COLLECTIONS,
  type Application,
  type Interview,
  type Project,
} from './types';

const PAGE = 100;
/** Lists are read again every 3 seconds while a CV is being read, else every 20. */
export const FAST_POLL = 3000;
export const SLOW_POLL = 20000;

function itemsOf<T>(data: unknown): T[] {
  return ((data as { list?: { items?: unknown[] } } | undefined)?.list?.items ??
    []) as T[];
}

export interface Who {
  userId: string;
  role: 'hr' | 'lead' | 'other';
  firstName: string;
}

/** Who is signed in: Hannah (role HR), a project lead, or someone else. null while loading. */
export function useWho(): Who | null {
  const userId = useAppSelector(selectUserId) ?? '';
  const user = useGetUserQuery(userId ? { id: userId } : skipToken);
  const config = useGetBenchwiseConfigQuery();
  if (!user.data || !config.data) return null;
  const info = user.data.user?.generalInfo;
  const roles = (user.data.user?.roles ?? []) as string[];
  const has = (name: string, id: string | null) =>
    roles.includes(name) || (!!id && roles.includes(id));
  const role = has('HR', config.data.hrRoleId)
    ? 'hr'
    : has('Project lead', config.data.leadRoleId)
      ? 'lead'
      : 'other';
  return {
    userId,
    role,
    firstName: info?.firstName || info?.displayName?.split(' ')[0] || 'there',
  };
}

export function useProjects() {
  const query = useFindCollectionQuery(
    { collectionName: COLLECTIONS.projects, pageSize: PAGE },
    { pollingInterval: SLOW_POLL, refetchOnFocus: true },
  );
  const projects = useMemo(
    () =>
      itemsOf<Project>(query.data)
        .filter((p) => p.stage !== 'closed')
        .sort((a, b) => (a.start_date ?? 0) - (b.start_date ?? 0)),
    [query.data],
  );
  return { ...query, projects };
}

/** Every application (Hannah), strongest fit first; faster while one is being read. */
export function useApplications(skip = false) {
  const query = useFindCollectionQuery(
    { collectionName: COLLECTIONS.applications, pageSize: PAGE },
    { pollingInterval: SLOW_POLL, refetchOnFocus: true, skip },
  );
  const applications = useMemo(
    () => [...itemsOf<Application>(query.data)].sort(byFitThenNewest),
    [query.data],
  );
  const moving = applications.some((a) => isOnItsWay(a.status));
  useFindCollectionQuery(
    { collectionName: COLLECTIONS.applications, pageSize: PAGE },
    { pollingInterval: moving ? FAST_POLL : 0, skip: skip || !moving },
  );
  return { ...query, applications };
}

export function useInterviews(skip = false) {
  const query = useFindCollectionQuery(
    { collectionName: COLLECTIONS.interviews, pageSize: PAGE },
    { pollingInterval: SLOW_POLL, refetchOnFocus: true, skip },
  );
  const interviews = useMemo(
    () =>
      [...itemsOf<Interview>(query.data)].sort(
        (a, b) => (a.starts_at ?? 0) - (b.starts_at ?? 0),
      ),
    [query.data],
  );
  return { ...query, interviews };
}

/** The project leads' names by user id (for "Lead: Joost Bakker"). */
export function useLeadNames(): Record<string, string> {
  const users = useGetUsersQuery({ pageSize: 100 });
  return useMemo(() => {
    const out: Record<string, string> = {};
    const list = ((users.data as { list?: { items?: unknown[] } } | undefined)
      ?.list?.items ?? []) as Array<{
      id?: string;
      generalInfo?: {
        displayName?: string;
        firstName?: string;
        lastName?: string;
      };
    }>;
    for (const u of list) {
      const g = u.generalInfo;
      const name =
        g?.displayName || [g?.firstName, g?.lastName].filter(Boolean).join(' ');
      if (u.id && name) out[u.id] = name;
    }
    return out;
  }, [users.data]);
}
