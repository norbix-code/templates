// The records of the invoice inbox, as they are stored in Norbix.
// One collection per kind of record; the field names are the collection's.

/** The collections this app reads and writes. */
export const COLLECTIONS = {
  invoices: 'inbox_invoices',
  statements: 'bank_statements',
  clients: 'office_clients',
  profiles: 'client_profiles',
} as const;

/** The taxonomy of expense categories (the category field's term ids). */
export const CATEGORY_TAXONOMY = 'expense-categories';

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export interface Money {
  value: number;
  currency: string;
}

/**
 * Where a file is on its way. The workflow "Invoice inbox" moves it:
 * uploaded → processing → processed | adjustments_required | waiting_for_review.
 * duplicate and replaced are set by the app and never read.
 */
export type InvoiceStatus =
  | 'uploaded'
  | 'processing'
  | 'processed'
  | 'adjustments_required'
  | 'waiting_for_review'
  | 'duplicate'
  | 'replaced';

/** Why a file needs another look (set by the workflow's rules). */
export type InvoiceProblem =
  | 'unreadable_total'
  | 'missing_date'
  | 'missing_supplier'
  | 'not_an_invoice'
  | 'other_company'
  | 'sums_do_not_add_up'
  | 'read_failed'
  | 'unknown_currency';

export type DocumentType = 'invoice' | 'credit_note' | 'receipt' | 'other';

/** One message of a conversation about an invoice or a bank statement. */
export interface Message {
  /** Seconds since 1970. */
  at: number;
  from_role: 'client' | 'accountant';
  author: string;
  text: string;
}

export interface TaxLine {
  rate: number;
  net: number | null;
  tax: number | null;
}

/** One file a client sent, and what the workflow read from it. */
export interface Invoice {
  _id: string;
  file_name: string;
  file?: string[] | null;
  /** SHA-256 of the bytes; the same file twice has the same one. */
  file_hash?: string | null;
  status: InvoiceStatus;
  uploaded_by?: string | null;
  client?: string | null;
  duplicate_of?: string | null;
  replaces?: string | null;
  replaced_by?: string | null;

  document_type?: DocumentType | null;
  language?: string | null;
  supplier?: string | null;
  supplier_tax_id?: string | null;
  invoice_number?: string | null;
  bill_to?: string | null;
  /** Seconds since 1970 (UTC). */
  invoice_date?: number | null;
  /** "2026-11" */
  month?: string | null;
  amount?: Money | null;
  tax?: Money | null;
  total?: Money | null;
  tax_lines?: TaxLine[] | null;
  /** A term id of the expense categories. */
  category?: string | null;
  /** The category's name, so a client (who may not read the taxonomy) sees it. */
  category_name?: string | null;
  confidence?: number | null;

  problem?: InvoiceProblem | null;
  /** A readable sentence from the rules (shown to Mia). */
  problem_detail?: string | null;
  /** The raw error of a failed step: for the office, never shown to the client. */
  read_error?: string | null;

  messages?: Message[] | null;
  messages_count?: number | null;
  _meta?: { createdOn?: number; modifiedOn?: number };
}

/** A client of the office. `login` is the user who signs in as this client. */
export interface OfficeClient {
  _id: string;
  name: string;
  first_name?: string;
  company?: string;
  email?: string;
  login?: string | null;
}

/** What a client says about their own company. Each client owns their row. */
export interface ClientProfile {
  _id?: string;
  company_name: string;
  contact_name?: string;
  phone?: string;
  tax_id?: string;
  address?: string;
  login?: string;
}

/** One transaction of a bank statement, as read (amount below zero = money out). */
export interface StatementLine {
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  currency?: string | null;
  counterparty?: string | null;
  description?: string | null;
  reference?: string | null;
}

/** Mia's own link: a transaction (its index in lines) to an invoice. */
export interface StatementLink {
  line: number;
  invoice: string;
}

/** A bank statement a client sent; the workflow "Bank statement" reads its lines. */
export interface Statement {
  _id: string;
  file_name: string;
  file?: string[] | null;
  file_hash?: string | null;
  status:
    | 'uploaded'
    | 'processing'
    | 'processed'
    | 'adjustments_required'
    | 'duplicate';
  uploaded_by?: string | null;
  client?: string | null;
  bank?: string | null;
  account?: string | null;
  currency?: string | null;
  period_from?: string | null;
  period_to?: string | null;
  opening_balance?: Money | null;
  closing_balance?: Money | null;
  lines?: StatementLine[] | null;
  lines_count?: number | null;
  /** Opening balance + the lines against the closing balance. */
  balance_check?: 'ok' | 'mismatch' | 'not_printed' | null;
  links?: StatementLink[] | null;
  problem?: 'not_a_statement' | 'no_lines' | 'read_failed' | null;
  read_error?: string | null;
  messages?: Message[] | null;
  messages_count?: number | null;
  _meta?: { createdOn?: number; modifiedOn?: number };
}

/** A file is still on its way: lists showing it ask Norbix again every 2 seconds. */
export function isOnItsWay(status: string): boolean {
  return status === 'uploaded' || status === 'processing';
}
