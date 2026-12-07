// Stagecall's own Norbix calls, added to the Norbix SDK slice (`norbixApi`,
// from @norbix.ai/react-redux) so they share its cache.
//
//   reads    a whole collection (rooms, slots, talks, …), the signed-in
//            person's own speaker / talks / attendee / tickets (findOwn)
//   writes   send a proposal (slides upload + speaker + talk), the organiser's
//            decision (answers the waiting review workflow), move a talk,
//            invite a speaker, buy a ticket (reserved, or paid at once in the
//            live demo's imitated purchase), save a room plan
//
// Every endpoint is a function of the live Norbix client: `(norbix) => …`.
// Cache tags are the library's own ("DatabaseCollections" + the collection
// name), so a write here refreshes every list of that collection.
// Who may read or write what is decided by Norbix (roles and policies).

import type { Norbix } from '@norbix.ai/ts';
import { norbixApi } from '@/services/norbix';
import { slidesProblem, storeFile } from './files';
import {
  COLLECTIONS,
  type Attendee,
  type CollectionName,
  type Speaker,
  type Talk,
  type Ticket,
} from '../types';

/** Large enough for one conference: ~40 speakers, ~60 slots, 400 tickets. */
const PAGE = 500;

const tag = (name: CollectionName) => ({
  type: 'DatabaseCollections' as const,
  id: name,
});

async function findAll<T>(
  norbix: Norbix,
  collection: CollectionName,
): Promise<T[]> {
  const res = await norbix.api.database.find({
    collectionName: collection,
    pageSize: PAGE,
  });
  return (res.list?.items ?? []) as unknown as T[];
}

async function findOwn<T>(
  norbix: Norbix,
  collection: CollectionName,
): Promise<T[]> {
  const res = await norbix.api.database.findOwn({
    collectionName: collection,
    pageSize: PAGE,
  });
  return (res.list?.items ?? []) as unknown as T[];
}

async function insert(
  norbix: Norbix,
  collection: CollectionName,
  doc: object,
): Promise<string> {
  const res = await norbix.api.database.insertOne({
    collectionName: collection,
    document: JSON.stringify(doc),
  });
  return (res as { id?: string }).id ?? '';
}

async function update(
  norbix: Norbix,
  collection: CollectionName,
  id: string,
  fields: object,
): Promise<true> {
  await norbix.api.database.updateOne({
    collectionName: collection,
    id,
    update: JSON.stringify(fields),
  });
  return true;
}

export interface ProposalArgs {
  userId: string;
  filesIntegrationId: string;
  speaker: Pick<Speaker, 'name' | 'email' | 'company' | 'country' | 'bio'> & {
    _id?: string;
  };
  talk: Pick<Talk, 'title' | 'abstract' | 'level' | 'track'>;
  slides?: File | null;
}

export interface TicketArgs {
  userId: string;
  attendee: Pick<Attendee, 'name' | 'email' | 'company'> & { _id?: string };
  kind: string;
  priceEur: number;
  /**
   * Sold at the desk by an organiser (the live demo's manager): the attendee
   * row is not tied to the seller's login.
   */
  deskSale?: boolean;
  /**
   * The live demo's imitated purchase (DEMO_MODE): no payment provider, no
   * key; the ticket is marked paid right away. Off in a cloned Stagecall,
   * where the Stripe payment marks it paid (workflow "Ticket paid").
   */
  imitate?: boolean;
}

/** What a paid ticket carries; written by the imitated purchase. */
export const IMITATED_PAYMENT = 'demo: no money moved';

export const conferenceApi = norbixApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Reads ────────────────────────────────────────────────────────

    /** Every record of one collection (the schedule, or the organiser's lists). */
    collection: build.query<unknown[], CollectionName>({
      query: (name) => (norbix) => findAll(norbix, name),
      providesTags: (_res, _err, name) => [tag(name)],
    }),

    /** The signed-in person's own records of one collection. */
    own: build.query<unknown[], CollectionName>({
      query: (name) => (norbix) => findOwn(norbix, name),
      providesTags: (_res, _err, name) => [tag(name)],
    }),

    /** A short-lived link to open a talk's slides. */
    slidesLink: build.mutation<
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
          if (found.publicUrl) return found.publicUrl;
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

    // ── Speakers ─────────────────────────────────────────────────────

    /**
     * A proposal: store the slides (if any), save the speaker's own record,
     * then add the talk. The new talk starts the workflow "Proposal review",
     * which waits for an organiser.
     */
    sendProposal: build.mutation<string, ProposalArgs>({
      query:
        ({ userId, filesIntegrationId, speaker, talk, slides }) =>
        async (norbix) => {
          if (slides) {
            const problem = slidesProblem(slides);
            if (problem) throw new Error(problem);
          }
          const person = {
            name: speaker.name.trim(),
            email: speaker.email.trim().toLowerCase(),
            company: speaker.company?.trim() ?? '',
            country: speaker.country?.trim() ?? '',
            bio: speaker.bio?.trim() ?? '',
            user: userId,
          };
          const speakerId = speaker._id
            ? (await update(norbix, COLLECTIONS.speakers, speaker._id, person),
              speaker._id)
            : await insert(norbix, COLLECTIONS.speakers, person);

          const fileId = slides
            ? await storeFile(
                norbix,
                filesIntegrationId,
                `slides/${userId}`,
                slides,
              )
            : null;

          return insert(norbix, COLLECTIONS.talks, {
            title: talk.title.trim(),
            abstract: talk.abstract.trim(),
            level: talk.level,
            track: talk.track,
            speaker: speakerId,
            speaker_name: person.name,
            speaker_email: person.email,
            status: 'submitted',
            submitted_by: userId,
            ...(fileId ? { slides: [fileId], slides_name: slides?.name } : {}),
          });
        },
      invalidatesTags: [tag(COLLECTIONS.talks), tag(COLLECTIONS.speakers)],
    }),

    /** New slides for a talk the speaker already sent. */
    replaceSlides: build.mutation<
      true,
      {
        talkId: string;
        userId: string;
        filesIntegrationId: string;
        slides: File;
      }
    >({
      query:
        ({ talkId, userId, filesIntegrationId, slides }) =>
        async (norbix) => {
          const problem = slidesProblem(slides);
          if (problem) throw new Error(problem);
          const fileId = await storeFile(
            norbix,
            filesIntegrationId,
            `slides/${userId}`,
            slides,
          );
          await update(norbix, COLLECTIONS.talks, talkId, {
            slides: [fileId],
            slides_name: slides.name,
          });
          return true;
        },
      invalidatesTags: [tag(COLLECTIONS.talks)],
    }),

    /**
     * Invite a speaker: Norbix Membership makes the login (role "Speaker") and
     * sends the invitation email; the speakers list gets their row.
     */
    inviteSpeaker: build.mutation<
      true,
      { name: string; email: string; company: string }
    >({
      query:
        ({ name, email, company }) =>
        async (norbix) => {
          const address = email.trim().toLowerCase();
          const fullName = name.trim();
          await norbix.api.membership.inviteUser({
            email: address,
            fullName,
            salutation: fullName.split(/\s+/)[0],
            // Authenticated too: it carries the own-record access (own talks, own slides)
            roles: ['Speaker', 'Authenticated'],
          });
          const users = await norbix.api.membership.getUsers({
            email: address,
            pageSize: 5,
          });
          const login = (
            (users.list?.items ?? []) as Array<{ id?: string; email?: string }>
          ).find((u) => (u.email ?? '').toLowerCase() === address);
          await insert(norbix, COLLECTIONS.speakers, {
            name: fullName,
            email: address,
            company: company.trim(),
            ...(login?.id ? { user: login.id } : {}),
          });
          return true;
        },
      invalidatesTags: [tag(COLLECTIONS.speakers), 'MembershipUsers'],
    }),

    // ── Organisers ───────────────────────────────────────────────────

    /**
     * The organiser's decision on a proposal. The review run is parked on a
     * wait with the key "talk-<id>"; the answer lets it go on, and the
     * workflow sets the talk's status and emails the speaker. This waits (up
     * to 15 seconds) until the talk shows the new status.
     */
    decideTalk: build.mutation<
      true,
      {
        workflowId: string;
        talkId: string;
        decision: 'approved' | 'rejected';
        note: string;
      }
    >({
      query:
        ({ workflowId, talkId, decision, note }) =>
        async (norbix) => {
          if (note.trim()) {
            await update(norbix, COLLECTIONS.talks, talkId, {
              review_note: note.trim(),
            });
          }
          await norbix.api.code.resumeCodeWorkflowRunByKey({
            id: workflowId,
            key: `talk-${talkId}`,
            decision,
          });
          for (let second = 0; second < 15; second += 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            const row = await norbix.api.database.findOne({
              collectionName: COLLECTIONS.talks,
              id: talkId,
            });
            const status = (row.result as { status?: string } | undefined)
              ?.status;
            if (status === 'accepted' || status === 'declined') break;
          }
          return true;
        },
      invalidatesTags: [tag(COLLECTIONS.talks)],
    }),

    /**
     * Put a talk in a slot (or take it out). A changed slot starts the
     * workflow "Talk moved", which emails the speaker the new time and room.
     */
    moveTalk: build.mutation<true, { talkId: string; slotId: string | null }>({
      query:
        ({ talkId, slotId }) =>
        (norbix) =>
          update(norbix, COLLECTIONS.talks, talkId, { slot: slotId }),
      invalidatesTags: [tag(COLLECTIONS.talks)],
    }),

    // ── Attendees ────────────────────────────────────────────────────

    /**
     * Reserve a ticket: save the attendee's own record and a ticket
     * "reserved". The card payment (Stripe, test mode) marks it paid: Stripe
     * tells Norbix, and the workflow "Ticket paid" updates the ticket.
     * Returns the ticket's id, which goes to the payment as its reference.
     */
    buyTicket: build.mutation<{ ticketId: string; paid: boolean }, TicketArgs>({
      query:
        ({ userId, attendee, kind, priceEur, deskSale, imitate }) =>
        async (norbix) => {
          const person = {
            name: attendee.name.trim(),
            email: attendee.email.trim().toLowerCase(),
            company: attendee.company?.trim() ?? '',
            ...(deskSale ? {} : { user: userId }),
          };
          const attendeeId = attendee._id
            ? (await update(
                norbix,
                COLLECTIONS.attendees,
                attendee._id,
                person,
              ),
              attendee._id)
            : await insert(norbix, COLLECTIONS.attendees, {
                ...person,
                plan: [],
              });
          const ticketId = await insert(norbix, COLLECTIONS.tickets, {
            attendee: attendeeId,
            attendee_name: person.name,
            email: person.email,
            kind,
            price: { value: priceEur, currency: 'EUR' },
            status: 'reserved',
            buyer: userId,
          } satisfies Omit<Ticket, '_id'>);
          if (!imitate) return { ticketId, paid: false };
          // The imitated purchase: straight to paid. The change to "paid"
          // starts the workflow "Ticket sold" (the volunteers' chat), the same
          // as after a real Stripe payment.
          await update(norbix, COLLECTIONS.tickets, ticketId, {
            status: 'paid',
            payment_ref: IMITATED_PAYMENT,
            paid_at: Math.floor(Date.now() / 1000),
          });
          return { ticketId, paid: true };
        },
      invalidatesTags: [tag(COLLECTIONS.tickets), tag(COLLECTIONS.attendees)],
    }),

    /** The attendee's room plan: the talks they want to see. */
    savePlan: build.mutation<true, { attendeeId: string; plan: string[] }>({
      query:
        ({ attendeeId, plan }) =>
        (norbix) =>
          update(norbix, COLLECTIONS.attendees, attendeeId, { plan }),
      invalidatesTags: [tag(COLLECTIONS.attendees)],
    }),
  }),
});

export const {
  useCollectionQuery,
  useOwnQuery,
  useSlidesLinkMutation,
  useSendProposalMutation,
  useReplaceSlidesMutation,
  useInviteSpeakerMutation,
  useDecideTalkMutation,
  useMoveTalkMutation,
  useBuyTicketMutation,
  useSavePlanMutation,
} = conferenceApi;
