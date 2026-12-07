// One bank statement: a summary line (covered / to check / without invoice),
// and, opened, every transaction with the invoice that covers it.
// Mia confirms or links by hand and asks for missing invoices; the client
// sends a missing invoice from its line.

import { useMemo, useState } from 'react';
import { Alert, Spinner } from '@/components/ui';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useUpdateOneMutation } from '@/services/norbix';
import { useAddMessageMutation, useSendInvoiceMutation } from '../api/inboxApi';
import { useInboxConfig } from '../hooks/useInboxConfig';
import {
  matchStatement,
  type LineMatch,
  type MatchState,
} from '../rules/match';
import { formatDate, formatMoney, plural, statementProblem } from '../text';
import {
  COLLECTIONS,
  isOnItsWay,
  type Invoice,
  type OfficeClient,
  type Statement,
  type StatementLink,
} from '../types';
import { FilePicker } from './FilePicker';
import { MessageThread } from './MessageThread';
import { Chip, StatusChip, type Tone } from './StatusChip';
import { useCan } from '../hooks/useWho';

const MATCH_CHIP: Record<MatchState, { tone: Tone; label: string }> = {
  matched: { tone: 'good', label: 'Invoice found' },
  linked: { tone: 'good', label: 'Linked by Mia' },
  possible: { tone: 'ask', label: 'Possible match' },
  none: { tone: 'warn', label: 'No invoice' },
  income: { tone: 'wait', label: 'Money in' },
};

interface Props {
  statement: Statement;
  /** The invoices of this statement's client. */
  invoices: Invoice[];
  client?: OfficeClient;
  open: boolean;
  onToggle: () => void;
  asAccountant: boolean;
  authorName: string;
}

export function StatementCard({
  statement: s,
  invoices,
  client,
  open,
  onToggle,
  asAccountant,
  authorName,
}: Props) {
  const matches = useMemo(
    () =>
      matchStatement(
        s.lines ?? [],
        s.currency ?? 'USD',
        invoices,
        s.links ?? [],
      ),
    [s.lines, s.currency, s.links, invoices],
  );
  const count = (state: MatchState) =>
    matches.filter((m) => m.state === state).length;
  const covered = count('matched') + count('linked');

  return (
    <section
      className="rounded-token-lg border border-border-token bg-surface"
      data-testid="statement"
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold text-fg">
            {s.bank || s.file_name}
            {s.account && (
              <span className="font-normal text-fg-muted"> · …{s.account}</span>
            )}
          </p>
          <p className="text-sm text-fg-muted">
            {client && `${client.name} · `}
            {s.period_from && s.period_to
              ? `${s.period_from} to ${s.period_to}`
              : s.file_name}
            {s.lines_count ? ` · ${plural(s.lines_count, 'transaction')}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {s.status === 'processed' ? (
            <>
              {covered > 0 && <Chip tone="good">{covered} covered</Chip>}
              {count('possible') > 0 && (
                <Chip tone="ask">{count('possible')} to check</Chip>
              )}
              {count('none') > 0 && (
                <Chip tone="warn">{count('none')} without invoice</Chip>
              )}
              {s.balance_check === 'mismatch' && (
                <Chip tone="warn">Balance does not add up</Chip>
              )}
            </>
          ) : (
            <StatusChip status={s.status} />
          )}
          {(s.messages_count ?? 0) > 0 && (
            <span className="text-xs text-brand">
              {plural(s.messages_count ?? 0, 'message')}
            </span>
          )}
        </div>
      </button>

      {open && (
        <div className="space-y-4 border-t border-border-token px-5 py-4">
          {isOnItsWay(s.status) && (
            <Spinner label="Reading the transactions…" />
          )}
          {s.status === 'adjustments_required' && (
            <Alert kind="error">{statementProblem(s)}</Alert>
          )}
          {asAccountant && s.read_error && (
            <details className="text-xs text-fg-muted">
              <summary className="cursor-pointer">
                Technical error (only you see this)
              </summary>
              <p className="mt-1 whitespace-pre-wrap">{s.read_error}</p>
            </details>
          )}
          {s.status === 'processed' && (
            <>
              <p className="text-sm text-fg-muted">{balanceSentence(s)}</p>
              <StatementLines
                statement={s}
                matches={matches}
                invoices={invoices}
                asAccountant={asAccountant}
                authorName={authorName}
              />
            </>
          )}
          <MessageThread
            collection={COLLECTIONS.statements}
            recordId={s._id}
            messages={s.messages ?? []}
            asAccountant={asAccountant}
            authorName={authorName}
          />
        </div>
      )}
    </section>
  );
}

function balanceSentence(s: Statement): string {
  switch (s.balance_check) {
    case 'ok':
      return `Opening ${formatMoney(s.opening_balance)} plus the transactions is the closing ${formatMoney(s.closing_balance)}: every line was read.`;
    case 'mismatch':
      return `The transactions do not add up to the closing balance ${formatMoney(s.closing_balance)}: a line may be missing. Please check the file.`;
    default:
      return 'The statement prints no balances, so the lines could not be checked against them.';
  }
}

/** "$864.21 to GREENLEAF WHOLESALE FOODS on 2026-11-27" */
function describePayment(m: LineMatch, currency: string): string {
  return `${formatMoney({ value: Math.abs(m.line.amount), currency: m.line.currency || currency })} to ${
    m.line.counterparty || 'an unknown payee'
  } on ${m.line.date}`;
}

function StatementLines({
  statement: s,
  matches,
  invoices,
  asAccountant,
  authorName,
}: {
  statement: Statement;
  matches: LineMatch[];
  invoices: Invoice[];
  asAccountant: boolean;
  authorName: string;
}) {
  const userId = useAppSelector(selectUserId) ?? '';
  const { filesIntegrationId } = useInboxConfig();
  const can = useCan();
  const [updateStatement, linkState] = useUpdateOneMutation();
  const [addMessage, askState] = useAddMessageMutation();
  const [sendInvoice, sendState] = useSendInvoiceMutation();
  const [linkingLine, setLinkingLine] = useState<number | null>(null);
  const currency = s.currency || 'USD';
  const links = s.links ?? [];
  const busy = linkState.isLoading || askState.isLoading || sendState.isLoading;
  const error = linkState.error ?? askState.error ?? sendState.error;

  /** Mia's own links are kept on the statement. */
  const saveLinks = (next: StatementLink[]) =>
    updateStatement({
      collectionName: COLLECTIONS.statements,
      id: s._id,
      update: JSON.stringify({ links: next }),
    });
  const link = (line: number, invoiceId: string) =>
    void saveLinks([
      ...links.filter((l) => l.line !== line),
      { line, invoice: invoiceId },
    ]);
  const unlink = (line: number) =>
    void saveLinks(links.filter((l) => l.line !== line));

  const askForInvoice = (m: LineMatch) =>
    void addMessage({
      collection: COLLECTIONS.statements,
      recordId: s._id,
      message: {
        from_role: 'accountant',
        author: authorName,
        text: `Please send me the invoice for ${describePayment(m, currency)}.`,
      },
      asAccountant: true,
    });

  const linkable = invoices.filter(
    (i) => i.total && i.status !== 'duplicate' && i.status !== 'replaced',
  );

  return (
    <>
      <div className="overflow-x-auto rounded-token-lg border border-border-token">
        <table
          className="w-full min-w-[640px] text-left text-sm"
          data-testid="statement-lines"
        >
          <thead className="text-xs uppercase tracking-wide text-fg-subtle">
            <tr>
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Paid to / from</th>
              <th className="px-3 py-2 text-right font-medium">Amount</th>
              <th className="px-3 py-2 font-medium">Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-token">
            {matches.map((m) => (
              <tr
                key={m.index}
                data-testid="statement-line"
                data-state={m.state}
              >
                <td className="whitespace-nowrap px-3 py-2 text-fg">
                  {m.line.date}
                </td>
                <td className="px-3 py-2">
                  <span className="text-fg">{m.line.counterparty || '—'}</span>
                  {m.line.description && (
                    <span className="block text-xs text-fg-subtle">
                      {m.line.description}
                    </span>
                  )}
                </td>
                <td
                  className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
                    m.line.amount < 0 ? 'text-fg' : 'text-success-fg'
                  }`}
                >
                  {formatMoney({
                    value: m.line.amount,
                    currency: m.line.currency || currency,
                  })}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip tone={MATCH_CHIP[m.state].tone}>
                      {MATCH_CHIP[m.state].label}
                    </Chip>
                    {m.invoice && (
                      <span className="text-xs text-fg-muted">
                        {m.invoice.supplier} ·{' '}
                        {formatDate(m.invoice.invoice_date) || 'no date'} ·{' '}
                        {formatMoney(m.invoice.total)}
                        {m.invoice.status !== 'processed' &&
                          ' (not complete yet)'}
                      </span>
                    )}
                  </div>

                  {asAccountant
                    ? can.write && (
                        <div className="mt-1 flex flex-wrap gap-3 text-xs">
                          {m.state === 'possible' && m.invoice && (
                            <LinkButton
                              disabled={busy}
                              onClick={() => link(m.index, m.invoice!._id)}
                            >
                              Confirm
                            </LinkButton>
                          )}
                          {m.state === 'linked' && (
                            <LinkButton
                              disabled={busy}
                              onClick={() => unlink(m.index)}
                            >
                              Unlink
                            </LinkButton>
                          )}
                          {(m.state === 'none' || m.state === 'possible') && (
                            <LinkButton
                              onClick={() =>
                                setLinkingLine(
                                  linkingLine === m.index ? null : m.index,
                                )
                              }
                            >
                              Link to an invoice
                            </LinkButton>
                          )}
                          {m.state === 'none' && (
                            <LinkButton
                              disabled={busy}
                              testId="ask-invoice"
                              onClick={() => askForInvoice(m)}
                            >
                              Ask for the invoice
                            </LinkButton>
                          )}
                        </div>
                      )
                    : m.state === 'none' && (
                        <div className="mt-1">
                          <FilePicker
                            label={
                              sendState.isLoading
                                ? 'Sending…'
                                : 'Send the invoice'
                            }
                            variant="secondary"
                            disabled={busy || !filesIntegrationId}
                            onFiles={([file]) =>
                              void sendInvoice({
                                file,
                                userId,
                                filesIntegrationId: filesIntegrationId!,
                              })
                            }
                          />
                        </div>
                      )}

                  {asAccountant && linkingLine === m.index && (
                    <select
                      className="mt-2 w-full rounded-token border border-border-token bg-surface px-2 py-1 text-xs"
                      defaultValue=""
                      onChange={(e) => {
                        setLinkingLine(null);
                        if (e.target.value) link(m.index, e.target.value);
                      }}
                    >
                      <option value="">Choose the invoice…</option>
                      {linkable.map((i) => (
                        <option key={i._id} value={i._id}>
                          {i.supplier ?? i.file_name} ·{' '}
                          {formatDate(i.invoice_date) || 'no date'} ·{' '}
                          {formatMoney(i.total)}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && (
        <Alert kind="error">{(error as { message?: string }).message}</Alert>
      )}
      {!asAccountant && matches.some((m) => m.state === 'none') && (
        <p className="text-xs text-fg-subtle">
          A payment without an invoice: send the invoice, and it is matched as
          soon as it is read.
        </p>
      )}
    </>
  );
}

function LinkButton({
  children,
  onClick,
  disabled,
  testId,
}: {
  children: string;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
      className="font-medium text-brand hover:underline disabled:opacity-50"
    >
      {children}
    </button>
  );
}
