// Which invoice covers which payment on a bank statement. Runs in the browser
// on the latest invoices, so a new invoice covers a payment at once.
//
//   matched   same currency, same amount (to the cent), dated -10..+90 days
//             around the payment; the nearest date wins; one invoice covers
//             one payment
//   possible  the supplier's name is in the bank line (often a payment in
//             another currency than the invoice), or the same currency and an
//             amount within 1 %; Mia confirms or links by hand
//   none      a payment with no invoice: Mia asks the client for it
//   income    money in that is not a credit note's refund (not an expense)
//   linked    Mia linked it by hand (wins over everything)

import type { Invoice, StatementLine, StatementLink } from '../types';

export type MatchState = 'matched' | 'possible' | 'none' | 'income' | 'linked';

export interface LineMatch {
  index: number;
  line: StatementLine;
  state: MatchState;
  invoice?: Invoice;
}

const DAY = 86400;

function lineSeconds(date: string): number | null {
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) ? null : t / 1000;
}

/** Lower case, no accents, words of 4+ letters: "Bäckereibedarf Müller GmbH" → backereibedarf, muller. */
function words(s?: string | null): string[] {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (w) =>
        w.length >= 4 &&
        !['gmbh', 'sarl', 'limited', 'company', 'inc.'].includes(w),
    );
}

function nameMatches(inv: Invoice, line: StatementLine): boolean {
  const hay = words(
    `${line.counterparty ?? ''} ${line.description ?? ''}`,
  ).join(' ');
  return words(inv.supplier).some((w) => hay.includes(w));
}

function withinDays(inv: Invoice, line: StatementLine): number | null {
  const paid = lineSeconds(line.date);
  if (paid === null) return null;
  if (!inv.invoice_date) return 0; // an undated invoice: the date cannot rule it out
  const d = (paid - inv.invoice_date) / DAY;
  return d >= -10 && d <= 90 ? Math.abs(d) : null;
}

export function matchStatement(
  lines: StatementLine[],
  statementCurrency: string,
  invoices: Invoice[],
  links: StatementLink[] = [],
): LineMatch[] {
  const usable = invoices.filter(
    (i) =>
      i.total &&
      typeof i.total.value === 'number' &&
      i.status !== 'duplicate' &&
      i.status !== 'replaced',
  );
  const byId = new Map(usable.map((i) => [i._id, i]));
  const used = new Set<string>();
  const out: LineMatch[] = lines.map((line, index) => ({
    index,
    line,
    state: 'none',
  }));

  // 1. Mia's own links
  for (const l of links) {
    const inv = byId.get(l.invoice);
    if (inv && out[l.line]) {
      out[l.line] = { ...out[l.line], state: 'linked', invoice: inv };
      used.add(inv._id);
    }
  }

  // 2. exact: same currency and amount, nearest date first
  const open = () => out.filter((m) => m.state === 'none');
  for (const m of open()) {
    const cur = (m.line.currency || statementCurrency || '').toUpperCase();
    const want = Math.abs(m.line.amount);
    const credit = m.line.amount > 0;
    let best: { inv: Invoice; d: number } | null = null;
    for (const inv of usable) {
      if (used.has(inv._id)) continue;
      const total = inv.total!.value;
      if (credit !== total < 0) continue; // money in matches a credit note, money out an invoice
      if ((inv.total!.currency || '').toUpperCase() !== cur) continue;
      if (Math.abs(Math.abs(total) - want) > 0.01) continue;
      const d = withinDays(inv, m.line);
      if (d === null) continue;
      if (!best || d < best.d) best = { inv, d };
    }
    if (best) {
      m.state = 'matched';
      m.invoice = best.inv;
      used.add(best.inv._id);
    }
  }

  // 3. possible: the supplier's name in the bank line, or an amount within 1 %
  for (const m of open()) {
    const cur = (m.line.currency || statementCurrency || '').toUpperCase();
    const want = Math.abs(m.line.amount);
    const credit = m.line.amount > 0;
    const candidates = usable
      .filter((inv) => !used.has(inv._id) && credit === inv.total!.value < 0)
      .map((inv) => ({ inv, d: withinDays(inv, m.line) }))
      .filter(
        (c) =>
          c.d !== null &&
          (nameMatches(c.inv, m.line) ||
            ((c.inv.total!.currency || '').toUpperCase() === cur &&
              Math.abs(Math.abs(c.inv.total!.value) - want) <= want * 0.01)),
      )
      .sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
    if (candidates[0]) {
      m.state = 'possible';
      m.invoice = candidates[0].inv;
      used.add(candidates[0].inv._id);
    }
  }

  // 4. money in that nothing explains is income, not a missing invoice
  for (const m of open()) if (m.line.amount > 0) m.state = 'income';
  return out;
}
