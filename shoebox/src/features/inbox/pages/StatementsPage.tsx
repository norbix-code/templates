// Bank statements. A client sends one (PDF, CSV export or photo); the workflow
// "Bank statement" reads its transactions; each payment is matched to an
// invoice in the browser (rules/match.ts). Mia sees every client's statements.

import { useState } from 'react';
import { Alert, Spinner } from '@/components/ui';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useSendStatementMutation } from '../api/inboxApi';
import { FilePicker } from '../components/FilePicker';
import { StatementCard } from '../components/StatementCard';
import { useInboxConfig } from '../hooks/useInboxConfig';
import {
  useAllInvoices,
  useAllStatements,
  useClientsById,
} from '../hooks/useOfficeData';
import { useOwnInvoices, useOwnStatements } from '../hooks/useOwnData';
import type { Invoice, OfficeClient, Statement } from '../types';

export function StatementsPage({
  asAccountant,
  firstName,
}: {
  asAccountant: boolean;
  firstName: string;
}) {
  return asAccountant ? (
    <OfficeStatements firstName={firstName} />
  ) : (
    <ClientStatements firstName={firstName} />
  );
}

function ClientStatements({ firstName }: { firstName: string }) {
  const userId = useAppSelector(selectUserId) ?? '';
  const { filesIntegrationId } = useInboxConfig();
  const { statements, error } = useOwnStatements();
  const { invoices } = useOwnInvoices();
  const [sendStatement, sent] = useSendStatementMutation();

  const send = async (files: File[]) => {
    if (!filesIntegrationId) return;
    for (const file of files) {
      const result = await sendStatement({ file, userId, filesIntegrationId });
      if ('error' in result) break;
    }
  };

  return (
    <>
      <Header
        text={`Hi ${firstName}. Send your bank statements: every payment is checked against your invoices.`}
      />
      <div className="mb-6 rounded-token-lg border-2 border-dashed border-border-token bg-surface px-5 py-6 text-center">
        <p className="mb-3 text-sm text-fg-muted">
          PDF, the CSV export from your online bank, or a photo
        </p>
        <FilePicker
          multiple
          label={sent.isLoading ? 'Sending…' : 'Choose a statement'}
          disabled={sent.isLoading}
          testId="statement-input"
          onFiles={(files) => void send(files)}
        />
      </div>
      {sent.isSuccess && (
        <Notice
          kind="success"
          text="Received. The transactions are being read…"
        />
      )}
      {(sent.error || error) && (
        <Notice
          kind="error"
          text={((sent.error ?? error) as { message?: string }).message ?? ''}
        />
      )}
      <StatementList
        statements={statements}
        invoicesOf={() => invoices ?? []}
        asAccountant={false}
        authorName={firstName}
        emptyText="No statements yet. Send the first one above."
      />
    </>
  );
}

function OfficeStatements({ firstName }: { firstName: string }) {
  const { statements: all, isLoading, error } = useAllStatements();
  const { invoices } = useAllInvoices();
  const clients = useClientsById();
  const [clientId, setClientId] = useState('');

  const clientIds = [
    ...new Set(all.map((s) => s.client).filter(Boolean)),
  ] as string[];
  const statements = all.filter((s) => !clientId || s.client === clientId);

  return (
    <>
      <Header text="Every payment and the invoice that covers it. Ask for the ones that are missing.">
        {clientIds.length > 0 && (
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="rounded-token border border-border-token bg-surface px-3 py-2 text-sm text-fg"
            name="statement_client"
          >
            <option value="">All clients</option>
            {clientIds.map((id) => (
              <option key={id} value={id}>
                {clients[id]?.name ?? 'Client'}
                {clients[id]?.company ? ` · ${clients[id]?.company}` : ''}
              </option>
            ))}
          </select>
        )}
      </Header>
      {error && (
        <Notice
          kind="error"
          text={(error as { message?: string }).message ?? ''}
        />
      )}
      <StatementList
        statements={isLoading ? null : statements}
        invoicesOf={(s) => invoices.filter((i) => i.client === s.client)}
        clients={clients}
        asAccountant
        authorName={firstName}
        emptyText="No statements yet."
      />
    </>
  );
}

function Header({
  text,
  children,
}: {
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-fg">Bank statements</h1>
        <p className="mt-1 text-sm text-fg-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}

function Notice({ kind, text }: { kind: 'success' | 'error'; text: string }) {
  return (
    <div className="mb-4">
      <Alert kind={kind}>{text}</Alert>
    </div>
  );
}

function StatementList({
  statements,
  invoicesOf,
  clients,
  asAccountant,
  authorName,
  emptyText,
}: {
  statements: Statement[] | null;
  /** The invoices a statement is matched against: its client's. */
  invoicesOf: (s: Statement) => Invoice[];
  clients?: Record<string, OfficeClient>;
  asAccountant: boolean;
  authorName: string;
  emptyText: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (statements === null) return <Spinner label="Loading statements…" />;
  if (statements.length === 0) {
    return (
      <p className="rounded-token-lg border border-border-token bg-surface px-5 py-6 text-sm text-fg-muted">
        {emptyText}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {statements.map((s) => (
        <StatementCard
          key={s._id}
          statement={s}
          invoices={invoicesOf(s)}
          client={s.client ? clients?.[s.client] : undefined}
          open={openId === s._id}
          onToggle={() => setOpenId(openId === s._id ? null : s._id)}
          asAccountant={asAccountant}
          authorName={authorName}
        />
      ))}
    </div>
  );
}
