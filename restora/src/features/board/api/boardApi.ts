// The board's Norbix calls, added to the Norbix SDK slice (`norbixApi`, from
// @norbix.ai/react-redux) so they share its cache.
//
//   reads    the whole board (Ray), a mechanic's own cards, the mechanics,
//            a signed link to open a photo
//   writes   change a card, give a card to a mechanic or to the AI, start the
//            AI search, choose an offer, add a photo
//
// Every endpoint is a function of the live Norbix client: `(norbix) => …`.
// Who may read or write what is decided by Norbix (roles and policies): a
// mechanic's findOwn returns only the cards they own, and Norbix refuses any
// other card.

import type { Norbix } from '@norbix.ai/ts';
import { norbixApi } from '@/services/norbix';
import { photoProblem, storeFile } from './files';
import {
  COLLECTIONS,
  type Card,
  type Car,
  type CollectionName,
  type Mechanic,
  type Offer,
  type PartGroup,
} from '../types';

/** One car has about 60 cards; a page of 100 holds a whole board. */
const PAGE = 100;

const tag = (name: CollectionName) => ({
  type: 'DatabaseCollections' as const,
  id: name,
});

async function findAll<T>(
  norbix: Norbix,
  collectionName: CollectionName,
  filter?: object,
): Promise<T[]> {
  const res = await norbix.api.database.find({
    collectionName,
    pageSize: PAGE,
    ...(filter ? { filter: JSON.stringify(filter) } : {}),
  });
  return (res.list?.items ?? []) as unknown as T[];
}

async function updateCard(
  norbix: Norbix,
  id: string,
  update: Partial<Card> | Record<string, unknown>,
) {
  await norbix.api.database.updateOne({
    collectionName: COLLECTIONS.cards,
    id,
    update: JSON.stringify(update),
  });
}

export interface Board {
  car: Car | null;
  groups: PartGroup[];
  cards: Card[];
  offers: Offer[];
}

export interface MyBoard {
  car: Car | null;
  groups: PartGroup[];
  cards: Card[];
}

export type AssignTo = { kind: 'ai' } | { kind: 'person'; userId: string };

export const boardApi = norbixApi.injectEndpoints({
  endpoints: (build) => ({
    /** Ray's whole board: the newest car, its columns, cards and offers. */
    board: build.query<Board, void>({
      query: () => async (norbix) => {
        const cars = await findAll<Car>(norbix, COLLECTIONS.cars);
        const car =
          [...cars].sort(
            (a, b) => (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
          )[0] ?? null;
        if (!car) return { car: null, groups: [], cards: [], offers: [] };
        const [groups, cards, offers] = await Promise.all([
          findAll<PartGroup>(norbix, COLLECTIONS.groups, { car: car._id }),
          findAll<Card>(norbix, COLLECTIONS.cards, { car: car._id }),
          findAll<Offer>(norbix, COLLECTIONS.offers),
        ]);
        return { car, groups, cards, offers };
      },
      providesTags: [
        tag(COLLECTIONS.cars),
        tag(COLLECTIONS.groups),
        tag(COLLECTIONS.cards),
        tag(COLLECTIONS.offers),
      ],
    }),

    /** A mechanic's own cards (the ones they own) and the column names. */
    myBoard: build.query<MyBoard, void>({
      query: () => async (norbix) => {
        const [own, groups, cars] = await Promise.all([
          norbix.api.database.findOwn({
            collectionName: COLLECTIONS.cards,
            pageSize: PAGE,
          }),
          findAll<PartGroup>(norbix, COLLECTIONS.groups),
          findAll<Car>(norbix, COLLECTIONS.cars),
        ]);
        const cards = (own.list?.items ?? []) as unknown as Card[];
        const car = cars.find((c) => c._id === cards[0]?.car) ?? null;
        return { car, groups, cards };
      },
      providesTags: [tag(COLLECTIONS.cards), tag(COLLECTIONS.groups)],
    }),

    /** The people with the role Mechanic: who a card can be given to. */
    mechanics: build.query<Mechanic[], { roleId: string }>({
      query:
        ({ roleId }) =>
        async (norbix) => {
          const res = await norbix.api.membership.getUsers({
            pageSize: 100,
            // the filter takes role ids: a role name is refused
            // ("Property RoleNames creation failed")
            roleNames: [roleId],
          });
          return (res.list?.items ?? [])
            .filter((u) => (u.roles ?? []).includes(roleId))
            .map((u) => ({
              id: u.id,
              name: u.generalInfo?.displayName ?? u.id,
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
        },
      providesTags: [{ type: 'MembershipUsers' as const, id: 'LIST' }],
    }),

    /** Change a card's state or text. A mechanic may change only their own. */
    updateCard: build.mutation<void, { id: string; update: Partial<Card> }>({
      query:
        ({ id, update }) =>
        (norbix) =>
          updateCard(norbix, id, update),
      invalidatesTags: [tag(COLLECTIONS.cards)],
    }),

    /**
     * Give a card to a mechanic or to the AI. A mechanic's card also becomes
     * theirs in Norbix (its owner), which is what lets them see it; an AI card
     * goes back to Ray.
     */
    assignCard: build.mutation<
      void,
      { card: Card; to: AssignTo; ownerId: string }
    >({
      query:
        ({ card, to, ownerId }) =>
        async (norbix) => {
          const person = to.kind === 'person';
          const status =
            person &&
            !['in_progress', 'waiting_for_part', 'done'].includes(card.status)
              ? 'todo'
              : !person && card.assignee_kind === 'person'
                ? 'todo'
                : card.status;
          await updateCard(norbix, card._id, {
            assignee_kind: to.kind,
            assignee: person ? to.userId : null,
            status,
            ...(!person && !card.part_name ? { part_name: card.title } : {}),
          });
          await norbix.api.database.changeResponsibility({
            collectionName: COLLECTIONS.cards,
            id: card._id,
            newResponsibleUserId: person ? to.userId : ownerId,
          });
        },
      invalidatesTags: [tag(COLLECTIONS.cards)],
    }),

    /**
     * Start the AI search on an AI card. The state "searching" starts the
     * workflow "Find part offers" in Norbix; it writes the offers back.
     */
    findOffers: build.mutation<void, { card: Card; partName: string }>({
      query:
        ({ card, partName }) =>
        (norbix) =>
          updateCard(norbix, card._id, {
            status: 'searching',
            part_name: partName.trim() || card.part_name || card.title,
            chosen_offer: null,
            ai_error: null,
          }),
      invalidatesTags: [tag(COLLECTIONS.cards)],
    }),

    /** Ray's choice of one offer (he buys it himself; nothing here buys). */
    chooseOffer: build.mutation<
      void,
      { cardId: string; offerId: string | null }
    >({
      query:
        ({ cardId, offerId }) =>
        (norbix) =>
          updateCard(norbix, cardId, { chosen_offer: offerId }),
      invalidatesTags: [tag(COLLECTIONS.cards)],
    }),

    /** Add one photo to a card: store it in Norbix Files, then add its id. */
    addPhoto: build.mutation<
      string,
      { card: Card; file: File; filesIntegrationId: string; userId: string }
    >({
      query:
        ({ card, file, filesIntegrationId, userId }) =>
        async (norbix) => {
          const problem = photoProblem(file);
          if (problem) throw new Error(problem);
          const fileId = await storeFile(
            norbix,
            filesIntegrationId,
            `cards/${card._id}/${userId}`,
            file,
          );
          await updateCard(norbix, card._id, {
            photos: [...(card.photos ?? []), fileId],
          });
          return fileId;
        },
      invalidatesTags: [tag(COLLECTIONS.cards)],
    }),

    /** A link to open a stored photo, good for a few minutes. */
    photoLink: build.query<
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
            expirationSeconds: 600,
          });
          return (signed as { url?: string }).url ?? null;
        },
      // a signed link runs out after 10 minutes; ask again after 8
      keepUnusedDataFor: 480,
    }),
  }),
});

export const {
  useBoardQuery,
  useMyBoardQuery,
  useMechanicsQuery,
  useUpdateCardMutation,
  useAssignCardMutation,
  useFindOffersMutation,
  useChooseOfferMutation,
  useAddPhotoMutation,
  usePhotoLinkQuery,
} = boardApi;
