// The invoice pages after sign-in. The sidebar links to these sections:
//   Mia (role "Accountant"): invoices, bank, clients, export
//   a client:                 invoices, bank statements, company
// This only picks the page. What a user may read is decided by Norbix
// (roles and policies), not here.

import { Navigate } from 'react-router-dom';
import { Alert, Spinner } from '@/components/ui';
import { ROUTES } from '@/routes';
import { useWho } from '../hooks/useWho';
import { ClientInboxPage } from './ClientInboxPage';
import { ClientsPage } from './ClientsPage';
import { CompanyPage } from './CompanyPage';
import { ExportPage } from './ExportPage';
import { OfficeInvoicesPage } from './OfficeInvoicesPage';
import { StatementsPage } from './StatementsPage';

export type Section = 'invoices' | 'bank' | 'clients' | 'export' | 'company';

const ACCOUNTANT_SECTIONS: Section[] = [
  'invoices',
  'bank',
  'clients',
  'export',
];
const CLIENT_SECTIONS: Section[] = ['invoices', 'bank', 'company'];

export function InboxHome({ section = 'invoices' }: { section?: Section }) {
  const who = useWho();
  if (!who) return <Spinner label="Loading…" />;
  if (who.problem) return <Alert kind="error">{who.problem}</Alert>;

  const asAccountant = who.role === 'accountant';
  const allowed = asAccountant ? ACCOUNTANT_SECTIONS : CLIENT_SECTIONS;
  if (!allowed.includes(section)) return <Navigate to={ROUTES.HOME} replace />;

  switch (section) {
    case 'bank':
      return (
        <StatementsPage asAccountant={asAccountant} firstName={who.firstName} />
      );
    case 'clients':
      return <ClientsPage />;
    case 'export':
      return <ExportPage />;
    case 'company':
      return <CompanyPage />;
    default:
      return asAccountant ? (
        <OfficeInvoicesPage firstName={who.firstName} />
      ) : (
        <ClientInboxPage firstName={who.firstName} />
      );
  }
}
