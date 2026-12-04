// The clinic pages' Norbix calls, added to the Norbix SDK slice (`norbixApi`,
// from @norbix.ai/react-redux) so they share its cache.
//
//   reads    the whole clinic (five collections), the owners' Norbix people
//            with their offers choice, the offer campaigns and their results
//   writes   finish a visit (note, weight, treatments) and book the next one,
//            add a pet record (file), a new owner, an owner's offers choice,
//            send an offer
//
// Every endpoint is a function of the live Norbix client: `(norbix) => …`.
// Who may read or write what is decided by Norbix (roles and policies).

import type { Norbix } from '@norbix.ai/ts';
import { norbixApi } from '@/services/norbix';
import { storeFile } from './files';
import { nextVaccine } from '../rules/clinic';
import {
  COLLECTIONS,
  type Clinic,
  type CollectionName,
  type Person,
  type Pet,
  type Treatment,
  type Visit,
} from '../types';

const collectionTag = (name: CollectionName) => ({
  type: 'DatabaseCollections' as const,
  id: name,
});
const ALL_TAGS = Object.values(COLLECTIONS).map(collectionTag);
const PEOPLE_TAG = { type: 'MembershipUsers' as const, id: 'owners' };

/** Every record of a collection, page by page (a small clinic: a few pages at most). */
async function findAll<T>(
  norbix: Norbix,
  collectionName: string,
): Promise<T[]> {
  const all: T[] = [];
  let startingAfter: string | undefined;
  for (let page = 0; page < 20; page++) {
    const res = await norbix.api.database.find({
      collectionName,
      pageSize: 200,
      ...(startingAfter ? { startingAfter } : {}),
    });
    const items = (res.list?.items ?? []) as unknown as T[];
    all.push(...items);
    if (!res.list?.hasMore || items.length === 0) break;
    startingAfter =
      res.list.startingAfter ??
      (items[items.length - 1] as unknown as { _id: string })._id;
  }
  return all;
}

const json = (doc: object) => JSON.stringify(doc);

/**
 * An owner's answer to offers, as Norbix keeps it: "no" blocks all marketing
 * messages to the person (reminders are transactional and still go). Blocking
 * only the topic "offers" (blockedTags) would be finer, but a Marketing SMS
 * campaign that includes such a person stays "Started" and never completes
 * (Norbix, 2026-12-02; see README, gaps), so a topic block is cleared here.
 */
export const OFFERS_TAG = 'offers';
const offersPreferences = (yes: boolean) => ({
  blockAllMarketingMessages: !yes,
  blockedTags: {} as never,
});

/** True when the person blocks offers: all marketing, or the "offers" topic. */
function blocksOffers(info?: {
  blockAllMarketingMessages?: boolean;
  blockedTags?: Record<string, Iterable<string>>;
}): boolean {
  if (!info) return true;
  if (info.blockAllMarketingMessages) return true;
  return Object.values(info.blockedTags ?? {}).some((tags) =>
    Array.from(tags ?? []).includes(OFFERS_TAG),
  );
}

export interface FinishVisitArgs {
  visit: Visit;
  pet: Pet;
  /** The vet who saw the pet (the signed-in user). */
  vetId: string;
  notes: string;
  weightKg: number | null;
  given: Treatment[];
  /** The next visit, or null when none is booked. */
  next: { date: number; reason: string } | null;
}

export interface NewOwnerArgs {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  offers: boolean;
  /** The id of the role every owner gets ("Pet owner"): they never sign in. */
  ownerRole: string;
}

export interface SendOfferArgs {
  smsIntegrationId: string;
  templateId: string;
  productName: string;
  /** "a sensitive stomach": the words the text uses. */
  need: string;
  /** The owners' Norbix people (usr_…). Norbix leaves out who said no. */
  recipients: string[];
}

export interface OfferCampaign {
  id: string;
  createdOn: string;
  productName: string;
  status: string;
  sent: number;
  blocked: number;
  failed: number;
  recipients: number;
}

export const clinicApi = norbixApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Reads ────────────────────────────────────────────────────────

    /** Owners, pets, visits, treatments and products, all at once. */
    clinic: build.query<Clinic, void>({
      query: () => async (norbix) => {
        const [owners, pets, visits, treatments, products] = await Promise.all([
          findAll<Clinic['owners'][number]>(norbix, COLLECTIONS.owners),
          findAll<Clinic['pets'][number]>(norbix, COLLECTIONS.pets),
          findAll<Clinic['visits'][number]>(norbix, COLLECTIONS.visits),
          findAll<Clinic['treatments'][number]>(norbix, COLLECTIONS.treatments),
          findAll<Clinic['products'][number]>(norbix, COLLECTIONS.products),
        ]);
        owners.sort((a, b) => a.last_name.localeCompare(b.last_name));
        return { owners, pets, visits, treatments, products };
      },
      providesTags: ALL_TAGS,
    }),

    /**
     * The owners as Norbix people: phone and the offers choice Norbix keeps.
     * `roleNames` takes role ids (a name is refused: "Expected prefix: pr_").
     */
    people: build.query<Record<string, Person>, { ownerRole: string }>({
      query:
        ({ ownerRole }) =>
        async (norbix) => {
          const res = await norbix.api.membership.getUsers({
            roleNames: [ownerRole],
            pageSize: 200,
          });
          const people: Record<string, Person> = {};
          for (const u of res.list?.items ?? []) {
            const info = u.generalInfo;
            people[u.id] = {
              id: u.id,
              name:
                [info?.firstName, info?.lastName].filter(Boolean).join(' ') ||
                info?.displayName ||
                u.email ||
                u.id,
              phone: (info as { phone?: string } | undefined)?.phone,
              blocksOffers: blocksOffers(info as never),
            };
          }
          return people;
        },
      providesTags: [PEOPLE_TAG],
    }),

    /** The offer texts sent so far, newest first, with Norbix's counts. */
    offerCampaigns: build.query<OfferCampaign[], { templateId: string }>({
      query:
        ({ templateId }) =>
        async (norbix) => {
          const res = await norbix.api.notifications.getSmsCampaigns({
            templateId,
            pageSize: 10,
          });
          const campaigns = res.list?.items ?? [];
          return Promise.all(
            campaigns.map(async (c): Promise<OfferCampaign> => {
              const stats = await norbix.api.notifications
                .getSmsCampaignStatistics({ id: c.viewId })
                .catch(() => null);
              const s = stats?.stats;
              const settings = c.recipients as unknown as {
                recipients?: string[];
                mappedTokens?: { key: string; value: string }[];
              };
              return {
                id: c.viewId,
                createdOn: c.createdOn,
                productName:
                  settings.mappedTokens?.find((t) => t.key === 'ProductName')
                    ?.value ?? '',
                status: c.status?.status ?? '',
                sent: s?.sent ?? 0,
                blocked: s?.blocked ?? 0,
                failed: s?.failed ?? 0,
                recipients: settings.recipients?.length ?? 0,
              };
            }),
          );
        },
      providesTags: [{ type: 'DatabaseCollections' as const, id: 'offers' }],
    }),

    /** The file names of a pet's records, from their storage path ("pets/<id>/<time>-<name>"). */
    recordNames: build.query<
      Record<string, string>,
      { filesIntegrationId: string; ids: string[] }
    >({
      query:
        ({ filesIntegrationId, ids }) =>
        async (norbix) => {
          const names: Record<string, string> = {};
          await Promise.all(
            ids.map(async (id) => {
              const found = await norbix.api.files
                .getFileById({ filesIntegrationId, id })
                .catch(() => null);
              const path = found?.file?.path ?? '';
              names[id] = path.split('/').pop()?.replace(/^\d+-/, '') || 'File';
            }),
          );
          return names;
        },
    }),

    /** A short-lived link to open a pet record. */
    fileLink: build.mutation<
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

    // ── Writes ───────────────────────────────────────────────────────

    /**
     * The vet's note at the end of a visit: the visit becomes done, the next
     * one is booked, and the pet gets its new weight, next visit and (when a
     * vaccine was given) the date the next vaccine is due.
     */
    finishVisit: build.mutation<boolean, FinishVisitArgs>({
      query:
        ({ visit, pet, vetId, notes, weightKg, given, next }) =>
        async (norbix) => {
          let nextId: string | undefined;
          if (next) {
            const inserted = await norbix.api.database.insertOne({
              collectionName: COLLECTIONS.visits,
              document: json({
                pet: pet._id,
                pet_owner: pet.pet_owner,
                date: next.date,
                status: 'booked',
                vet: vetId,
                reason: next.reason,
              }),
            });
            nextId = (inserted as { id?: string }).id;
          }
          await norbix.api.database.updateOne({
            collectionName: COLLECTIONS.visits,
            id: visit._id,
            update: json({
              status: 'done',
              vet: visit.vet || vetId,
              notes,
              treatments: given.map((t) => t._id),
              ...(weightKg ? { weight_kg: weightKg } : {}),
              ...(nextId ? { next_visit: nextId } : {}),
            }),
          });
          const vaccine = nextVaccine(visit.date, given);
          await norbix.api.database.updateOne({
            collectionName: COLLECTIONS.pets,
            id: pet._id,
            update: json({
              ...(weightKg ? { weight_kg: weightKg } : {}),
              ...(next ? { next_visit: next.date } : {}),
              ...(vaccine
                ? { vaccine_name: vaccine.name, vaccine_due: vaccine.due }
                : {}),
            }),
          });
          return true; // RTK Query takes no undefined result
        },
      invalidatesTags: [
        collectionTag(COLLECTIONS.visits),
        collectionTag(COLLECTIONS.pets),
      ],
    }),

    /** Store a file in Norbix Files and add it to the pet's records. */
    addRecord: build.mutation<
      boolean,
      { pet: Pet; file: File; filesIntegrationId: string }
    >({
      query:
        ({ pet, file, filesIntegrationId }) =>
        async (norbix) => {
          const id = await storeFile(
            norbix,
            filesIntegrationId,
            `pets/${pet._id}`,
            file,
          );
          await norbix.api.database.updateOne({
            collectionName: COLLECTIONS.pets,
            id: pet._id,
            update: json({ records: [...(pet.records ?? []), id] }),
          });
          return true; // RTK Query takes no undefined result
        },
      invalidatesTags: [collectionTag(COLLECTIONS.pets)],
    }),

    /**
     * A new owner: a Norbix person (invited with the role "Pet owner"; they
     * never sign in), their phone and offers choice, then the owner record.
     */
    newOwner: build.mutation<string, NewOwnerArgs>({
      query: (a) => async (norbix) => {
        const fullName = `${a.firstName} ${a.lastName}`;
        await norbix.api.membership.inviteUser({
          email: a.email,
          fullName,
          roles: [a.ownerRole],
        });
        const found = await norbix.api.membership.getUsers({
          email: a.email,
          pageSize: 1,
        });
        const userId = found.list?.items?.[0]?.id;
        if (!userId) throw new Error('Norbix did not return the new person.');
        await norbix.api.membership.updateUser({
          id: userId,
          userGeneralInfo: {
            firstName: a.firstName,
            lastName: a.lastName,
            displayName: fullName,
            phone: a.phone,
            city: a.city,
          } as never,
        });
        await norbix.api.membership.updateUserPreferences({
          id: userId,
          ...offersPreferences(a.offers),
        });
        const inserted = await norbix.api.database.insertOne({
          collectionName: COLLECTIONS.owners,
          document: json({
            first_name: a.firstName,
            last_name: a.lastName,
            email: a.email,
            phone: a.phone,
            city: a.city,
            login: userId,
            client_since: Math.floor(Date.now() / 1000),
          }),
        });
        return (inserted as { id?: string }).id ?? '';
      },
      invalidatesTags: [collectionTag(COLLECTIONS.owners), PEOPLE_TAG],
    }),

    /** The owner's answer to "may we send you offers?", kept by Norbix. */
    setOffers: build.mutation<boolean, { userId: string; yes: boolean }>({
      query:
        ({ userId, yes }) =>
        async (norbix) => {
          await norbix.api.membership.updateUserPreferences({
            id: userId,
            ...offersPreferences(yes),
          });
          return true; // RTK Query takes no undefined result
        },
      invalidatesTags: [PEOPLE_TAG],
    }),

    /**
     * Send an offer text: one Norbix SMS campaign to the owners of the pets
     * that need the product. The template is Marketing (tag "offers"), so
     * Norbix itself leaves out every owner who said no.
     */
    sendOffer: build.mutation<string, SendOfferArgs>({
      query: (a) => async (norbix) => {
        const tokens = [
          { key: 'ProductName', value: a.productName },
          { key: 'Need', value: a.need },
        ].map((t) => ({ ...t, resolver: 'Custom' }));
        const res = await norbix.api.notifications.createSmsCampaign({
          templateId: a.templateId,
          integrationId: a.smsIntegrationId,
          deliveryType: 'SpecifiedUsers' as never,
          specifiedUsers: {
            recipientsSourceType: 'SpecifiedUsers',
            recipients: a.recipients,
            mappedTokens: tokens,
          } as never,
          sendNow: true,
        });
        return (res as { id?: string }).id ?? '';
      },
      invalidatesTags: [{ type: 'DatabaseCollections' as const, id: 'offers' }],
    }),
  }),
});

export const {
  useClinicQuery,
  usePeopleQuery,
  useOfferCampaignsQuery,
  useRecordNamesQuery,
  useFileLinkMutation,
  useFinishVisitMutation,
  useAddRecordMutation,
  useNewOwnerMutation,
  useSetOffersMutation,
  useSendOfferMutation,
} = clinicApi;
