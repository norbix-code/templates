// The conference data a page needs, in one line each. Lists ask Norbix again
// every 20 seconds, so a change made elsewhere (a decision, a paid ticket)
// shows up without a reload.

import { useGetStagecallConfigQuery } from '@/services/portalApi';
import {
  useCollectionQuery,
  useOwnQuery,
  useSlidesLinkMutation,
} from '../api/conferenceApi';
import {
  COLLECTIONS,
  type Attendee,
  type CollectionName,
  type Room,
  type Slot,
  type Speaker,
  type Talk,
  type Ticket,
} from '../types';

const POLL = { pollingInterval: 20_000 };

function useList<T>(
  name: CollectionName,
  pollingInterval = POLL.pollingInterval,
) {
  const q = useCollectionQuery(name, { pollingInterval });
  return { items: (q.data ?? []) as T[], loading: q.isLoading, error: q.error };
}

function useOwnList<T>(name: CollectionName) {
  const q = useOwnQuery(name, POLL);
  return { items: (q.data ?? []) as T[], loading: q.isLoading, error: q.error };
}

export const useRooms = () => useList<Room>(COLLECTIONS.rooms, 0);
export const useSlots = () => useList<Slot>(COLLECTIONS.slots, 0);
export const useTalks = (pollingInterval?: number) =>
  useList<Talk>(COLLECTIONS.talks, pollingInterval);
export const useSpeakers = () => useList<Speaker>(COLLECTIONS.speakers);
export const useTickets = (pollingInterval?: number) =>
  useList<Ticket>(COLLECTIONS.tickets, pollingInterval);
export const useAttendees = () => useList<Attendee>(COLLECTIONS.attendees);

export const useOwnSpeaker = () => useOwnList<Speaker>(COLLECTIONS.speakers);
export const useOwnTalks = () => useOwnList<Talk>(COLLECTIONS.talks);
export const useOwnAttendee = () => useOwnList<Attendee>(COLLECTIONS.attendees);
export const useOwnTickets = () => useOwnList<Ticket>(COLLECTIONS.tickets);

/** The ids and links from the server's settings. */
export function useStagecallConfig() {
  return useGetStagecallConfigQuery().data ?? null;
}

/** Opens a talk's slides in a new tab (a signed link, good for 5 minutes). */
export function useOpenSlides() {
  const config = useStagecallConfig();
  const [getLink] = useSlidesLinkMutation();
  return async (fileId: string | undefined) => {
    if (!fileId || !config?.filesIntegrationId) return;
    const url = await getLink({
      filesIntegrationId: config.filesIntegrationId,
      fileId,
    })
      .unwrap()
      .catch(() => null);
    if (url) window.open(url, '_blank', 'noopener');
  };
}
