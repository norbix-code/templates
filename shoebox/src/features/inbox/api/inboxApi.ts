// The invoice pages' own Norbix calls, added to the Norbix SDK slice
// (`norbixApi`, from @norbix.ai/react-redux) so they share its cache.
//
// The library already ships hooks for plain reads and writes (find, update,
// delete, users, terms: see src/services/norbix.ts). The endpoints here are
// the ones it does not have, or that take several steps:
//
//   reads    a client's own rows (findOwn), a client's own profile
//   writes   send an invoice or a bank statement (upload + record), replace an
//            invoice with a new file, add a message, Mia's decision, invite a
//            client, save a profile, a signed link to open a file
//
// Every endpoint is a function of the live Norbix client: `(norbix) => …`.
// Cache tags are the library's own ("DatabaseCollections" + the collection
// name, "MembershipUsers"), so a write here refreshes the library's lists too.
// Who may read or write what is decided by Norbix (roles and policies), not here.

import type { Norbix } from '@norbix.ai/ts';
import { norbixApi } from '@/services/norbix';
import {
  fingerprint,
  invoiceFileProblem,
  statementFileProblem,
  storeFile,
} from './files';
import {
  COLLECTIONS,
  type ClientProfile,
  type CollectionName,
  type Invoice,
  type Message,
  type OfficeClient,
  type Statement,
} from '../types';

/** A page large enough for a small office; the lists are not paged yet. */
const PAGE = 100;

export const collectionTag = (name: CollectionName) => ({
  type: 'DatabaseCollections' as const,
  id: name,
});

const newestFirst = <T extends { _meta?: { createdOn?: number } }>(
  items: T[],
): T[] =>
  [...items].sort(
    (a, b) => (b._meta?.createdOn ?? 0) - (a._meta?.createdOn ?? 0),
  );

export interface SendFileArgs {
  file: File;
  /** The signed-in user (usr_…): the workflow finds the client by it. */
  userId: string;
  filesIntegrationId: string;
}

export interface AddMessageArgs {
  collection: CollectionName;
  recordId: string;
  message: Pick<Message, 'from_role' | 'author' | 'text'>;
  /** Mia reads any row; a client reads only their own. */
  asAccountant: boolean;
}

/**
 * Send one invoice file: store it, then add its record. The new record starts
 * the workflow "Invoice inbox". A file the client sent before gets a "sent
 * twice" row and is not read again; as a replacement it is refused.
 */
async function sendInvoiceFile(
  norbix: Norbix,
  {
    file,
    userId,
    filesIntegrationId,
    replaces,
  }: SendFileArgs & { replaces?: string },
): Promise<string> {
  const problem = invoiceFileProblem(file);
  if (problem) throw new Error(problem);

  const hash = await fingerprint(file);
  const before = await norbix.api.database.findOwn({
    collectionName: COLLECTIONS.invoices,
    filter: JSON.stringify({ file_hash: hash }),
    pageSize: 1,
  });
  const first = before.list?.items?.[0] as unknown as Invoice | undefined;

  if (first && replaces) {
    throw new Error(
      'This is the same file you sent before. Please choose the new one.',
    );
  }
  if (first) {
    const dup = await norbix.api.database.insertOne({
      collectionName: COLLECTIONS.invoices,
      document: JSON.stringify({
        file_name: file.name,
        file_hash: hash,
        duplicate_of: first._id,
        status: 'duplicate',
        uploaded_by: userId,
      }),
    });
    return (dup as { id?: string }).id ?? '';
  }

  const fileId = await storeFile(
    norbix,
    filesIntegrationId,
    `invoices/${userId}`,
    file,
  );
  const inserted = await norbix.api.database.insertOne({
    collectionName: COLLECTIONS.invoices,
    document: JSON.stringify({
      file_name: file.name,
      file: [fileId],
      file_hash: hash,
      ...(replaces ? { replaces } : {}),
      received_as: file.type === 'application/pdf' ? 'PDF' : 'Photo',
      status: 'uploaded',
      uploaded_by: userId,
    }),
  });
  return (inserted as { id?: string }).id ?? '';
}

export const inboxApi = norbixApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Reads ────────────────────────────────────────────────────────

    /** The signed-in client's own invoices, newest first. */
    ownInvoices: build.query<Invoice[], void>({
      query: () => async (norbix) => {
        const res = await norbix.api.database.findOwn({
          collectionName: COLLECTIONS.invoices,
          pageSize: PAGE,
        });
        return newestFirst((res.list?.items ?? []) as unknown as Invoice[]);
      },
      providesTags: [collectionTag(COLLECTIONS.invoices)],
    }),

    /** The signed-in client's own bank statements, newest first. */
    ownStatements: build.query<Statement[], void>({
      query: () => async (norbix) => {
        const res = await norbix.api.database.findOwn({
          collectionName: COLLECTIONS.statements,
          pageSize: PAGE,
        });
        return newestFirst((res.list?.items ?? []) as unknown as Statement[]);
      },
      providesTags: [collectionTag(COLLECTIONS.statements)],
    }),

    /** The signed-in client's company details, or null before they fill them in. */
    ownProfile: build.query<ClientProfile | null, void>({
      query: () => async (norbix) => {
        const res = await norbix.api.database.findOwn({
          collectionName: COLLECTIONS.profiles,
          pageSize: 1,
        });
        return (res.list?.items?.[0] ??
          null) as unknown as ClientProfile | null;
      },
      providesTags: [collectionTag(COLLECTIONS.profiles)],
    }),

    // ── Sending files ────────────────────────────────────────────────

    /**
     * Send one invoice file: store it, then add its record. The new record
     * starts the workflow "Invoice inbox". A file the client sent before gets
     * a "sent twice" row and is not read again.
     */
    /** Send one invoice file (see sendInvoiceFile). */
    sendInvoice: build.mutation<string, SendFileArgs & { replaces?: string }>({
      query: (args) => (norbix) => sendInvoiceFile(norbix, args),
      invalidatesTags: [collectionTag(COLLECTIONS.invoices)],
    }),

    /**
     * A new file for an invoice that needs another look (or was read wrong):
     * a new row is read like any other, and the old row becomes "replaced" and
     * points to it. Not while Mia decides: her open decision would be left behind.
     */
    replaceInvoice: build.mutation<string, SendFileArgs & { old: Invoice }>({
      query:
        ({ old, ...send }) =>
        async (norbix) => {
          if (old.status === 'waiting_for_review') {
            throw new Error(
              'Mia is looking at this one. Please wait for her answer.',
            );
          }
          const newId = await sendInvoiceFile(norbix, {
            ...send,
            replaces: old._id,
          });
          await norbix.api.database.updateOne({
            collectionName: COLLECTIONS.invoices,
            id: old._id,
            update: JSON.stringify({ status: 'replaced', replaced_by: newId }),
          });
          return newId;
        },
      invalidatesTags: [collectionTag(COLLECTIONS.invoices)],
    }),

    /** Store a bank statement and add its row; the workflow "Bank statement" reads it. */
    sendStatement: build.mutation<string, SendFileArgs>({
      query:
        ({ file, userId, filesIntegrationId }) =>
        async (norbix) => {
          const problem = statementFileProblem(file);
          if (problem) throw new Error(problem);

          const hash = await fingerprint(file);
          const before = await norbix.api.database.findOwn({
            collectionName: COLLECTIONS.statements,
            filter: JSON.stringify({ file_hash: hash }),
            pageSize: 1,
          });
          if (before.list?.items?.length)
            throw new Error('You sent this statement before.');

          const fileId = await storeFile(
            norbix,
            filesIntegrationId,
            `statements/${userId}`,
            file,
          );
          const inserted = await norbix.api.database.insertOne({
            collectionName: COLLECTIONS.statements,
            document: JSON.stringify({
              file_name: file.name,
              file: [fileId],
              file_hash: hash,
              status: 'uploaded',
              uploaded_by: userId,
            }),
          });
          return (inserted as { id?: string }).id ?? '';
        },
      invalidatesTags: [collectionTag(COLLECTIONS.statements)],
    }),

    /** A link to open a stored file, good for a few minutes (so never cached). */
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

    // ── Conversation and decisions ───────────────────────────────────

    /**
     * Add a message to the conversation of an invoice or a bank statement.
     * The records API takes no append operator, so the list is read fresh and
     * written back whole. The workflows "Invoice messages" / "Bank statement
     * messages" see messages_count grow and email the other side.
     */
    addMessage: build.mutation<Message[], AddMessageArgs>({
      query:
        ({ collection, recordId, message, asAccountant }) =>
        async (norbix) => {
          const fresh = asAccountant
            ? (
                await norbix.api.database.findOne({
                  collectionName: collection,
                  id: recordId,
                })
              ).result
            : (
                await norbix.api.database.findOwn({
                  collectionName: collection,
                  filter: JSON.stringify({ _id: { $oid: recordId } }),
                  pageSize: 1,
                })
              ).list?.items?.[0];
          const before = ((fresh as { messages?: Message[] } | undefined)
            ?.messages ?? []) as Message[];
          const messages: Message[] = [
            ...before,
            {
              ...message,
              text: message.text.trim().slice(0, 2000),
              at: Math.floor(Date.now() / 1000),
            },
          ];
          await norbix.api.database.updateOne({
            collectionName: collection,
            id: recordId,
            update: JSON.stringify({
              messages,
              messages_count: messages.length,
            }),
          });
          return messages;
        },
      invalidatesTags: (_res, _err, arg) => [collectionTag(arg.collection)],
    }),

    /**
     * Mia's answer on an invoice that waits for her. The workflow run is parked
     * on a wait with the key "invoice-<record id>"; the answer lets it go on,
     * and the workflow sets the record's state. This waits (up to 15 seconds)
     * until the record shows the new state, so the page moves at once.
     */
    decideInvoice: build.mutation<
      void,
      {
        workflowId: string;
        invoiceId: string;
        decision: 'approved' | 'rejected';
      }
    >({
      query:
        ({ workflowId, invoiceId, decision }) =>
        async (norbix) => {
          await norbix.api.code.resumeCodeWorkflowRunByKey({
            id: workflowId,
            key: `invoice-${invoiceId}`,
            decision,
          });
          for (let second = 0; second < 15; second += 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            const row = await norbix.api.database.findOne({
              collectionName: COLLECTIONS.invoices,
              id: invoiceId,
            });
            if (
              (row.result as { status?: string } | undefined)?.status !==
              'waiting_for_review'
            ) {
              break;
            }
          }
        },
      invalidatesTags: [collectionTag(COLLECTIONS.invoices)],
    }),

    // ── Clients ──────────────────────────────────────────────────────

    /**
     * Mia invites a client with Norbix Membership: Norbix makes the login
     * (status "Invited") and sends the invitation email; the client sets a
     * password from the link. The client row is made (or found by email) and
     * tied to the login, so the workflow knows whose invoices they are.
     */
    inviteClient: build.mutation<
      void,
      { fullName: string; company: string; email: string }
    >({
      query:
        ({ fullName, company, email }) =>
        async (norbix) => {
          const address = email.trim().toLowerCase();
          const name = fullName.trim();
          const firstName = name.split(/\s+/)[0] ?? name;

          await norbix.api.membership.inviteUser({
            email: address,
            fullName: name,
            salutation: firstName,
          });

          const users = await norbix.api.membership.getUsers({
            email: address,
            pageSize: 5,
          });
          const login = (
            (users.list?.items ?? []) as Array<{ id?: string; email?: string }>
          ).find((u) => (u.email ?? '').toLowerCase() === address);
          const existing = await norbix.api.database.find({
            collectionName: COLLECTIONS.clients,
            filter: JSON.stringify({ email: address }),
            pageSize: 1,
          });
          const row = existing.list?.items?.[0] as unknown as
            OfficeClient | undefined;
          const fields = {
            name,
            first_name: firstName,
            company: company.trim(),
            email: address,
            stage: 'Client',
            ...(login?.id ? { login: login.id } : {}),
          };
          if (row) {
            await norbix.api.database.updateOne({
              collectionName: COLLECTIONS.clients,
              id: row._id,
              update: JSON.stringify(fields),
            });
          } else {
            await norbix.api.database.insertOne({
              collectionName: COLLECTIONS.clients,
              document: JSON.stringify({ ...fields, service: 'Bookkeeping' }),
            });
          }
        },
      invalidatesTags: [collectionTag(COLLECTIONS.clients), 'MembershipUsers'],
    }),

    /** Save the client's own company details (one row per client). */
    saveProfile: build.mutation<
      void,
      { profile: ClientProfile; userId: string }
    >({
      query:
        ({ profile, userId }) =>
        async (norbix) => {
          const fields: Record<string, string> = {
            company_name: profile.company_name.trim(),
            contact_name: (profile.contact_name ?? '').trim(),
            tax_id: (profile.tax_id ?? '').trim(),
            address: (profile.address ?? '').trim(),
            login: userId,
          };
          const phone = (profile.phone ?? '').trim();
          if (phone) fields.phone = phone;
          if (profile._id) {
            await norbix.api.database.updateOne({
              collectionName: COLLECTIONS.profiles,
              id: profile._id,
              update: JSON.stringify(fields),
            });
          } else {
            await norbix.api.database.insertOne({
              collectionName: COLLECTIONS.profiles,
              document: JSON.stringify(fields),
            });
          }
        },
      invalidatesTags: [collectionTag(COLLECTIONS.profiles)],
    }),
  }),
});

export const {
  useOwnInvoicesQuery,
  useOwnStatementsQuery,
  useOwnProfileQuery,
  useSendInvoiceMutation,
  useReplaceInvoiceMutation,
  useSendStatementMutation,
  useFileLinkMutation,
  useAddMessageMutation,
  useDecideInvoiceMutation,
  useInviteClientMutation,
  useSaveProfileMutation,
} = inboxApi;
