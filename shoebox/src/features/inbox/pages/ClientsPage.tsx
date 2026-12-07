// Mia's Clients page: invite a client (Norbix Membership's own invitation),
// and see who has joined and what they wrote about their company.

import { useState, type FormEvent } from 'react';
import { Alert, Button, Spinner, TextField } from '@/components/ui';
import { useInviteClientMutation } from '../api/inboxApi';
import { Chip } from '../components/StatusChip';
import { useClientRows } from '../hooks/useOfficeData';
import { useCan } from '../hooks/useWho';
import { useAppDispatch } from '@/app/hooks';
import { portalApi } from '@/services/portalApi';

export function ClientsPage() {
  const { rows, isLoading, error } = useClientRows();
  const can = useCan();

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-fg">Clients</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Invite a client and see who has joined.
        </p>
      </div>

      {can.invite ? (
        <InviteForm />
      ) : (
        <p className="text-sm text-fg-muted">
          Inviting clients is switched off for this demo login.
        </p>
      )}

      {error && (
        <div className="mt-4">
          <Alert kind="error">{(error as { message?: string }).message}</Alert>
        </div>
      )}

      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-fg-muted">
        Your clients
      </h2>
      {isLoading ? (
        <Spinner label="Loading clients…" />
      ) : (
        <div className="overflow-x-auto rounded-token-lg border border-border-token bg-surface">
          <table
            className="w-full min-w-[720px] text-left text-sm"
            data-testid="client-list"
          >
            <thead className="text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="px-4 py-2 font-medium">Client</th>
                <th className="px-4 py-2 font-medium">Company</th>
                <th className="px-4 py-2 font-medium">VAT / tax id</th>
                <th className="px-4 py-2 font-medium">Contact</th>
                <th className="px-4 py-2 font-medium">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-token">
              {rows.map(({ client, status, profile }) => (
                <tr key={client._id} data-testid="client-row">
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-fg">{client.name}</span>
                    <span className="block text-xs text-fg-subtle">
                      {client.email}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-fg">
                    {profile?.company_name || client.company || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-fg">
                    {profile?.tax_id || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-fg">
                    {[profile?.contact_name, profile?.phone]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    <Access status={status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** The login's state in words: Invited, Joined, Blocked. */
function Access({ status }: { status: string | null }) {
  switch (status) {
    case null:
      return <span className="text-xs text-fg-subtle">Not invited</span>;
    case 'Invited':
      return <Chip tone="ask">Invited</Chip>;
    case 'Registered':
    case 'Active':
      return <Chip tone="good">Joined</Chip>;
    case 'Blocked':
      return <Chip tone="warn">Blocked</Chip>;
    default:
      return <Chip tone="wait">{status}</Chip>;
  }
}

function InviteForm() {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const dispatch = useAppDispatch();
  const [invite, { isLoading, isSuccess, error, originalArgs }] =
    useInviteClientMutation();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setProblem('Please write a name and an email address.');
      return;
    }
    setProblem(null);
    const result = await invite({ fullName: name, company, email });
    if (!('error' in result)) {
      // the joined / invited state comes from the app's server route
      dispatch(portalApi.util.invalidateTags(['ClientLogins']));
      setName('');
      setCompany('');
      setEmail('');
    }
  };

  const invitedFirstName = originalArgs?.fullName.trim().split(/\s+/)[0];

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="rounded-token-lg border border-border-token bg-surface p-5"
      data-testid="invite-form"
    >
      <h2 className="text-base font-semibold text-fg">Invite a client</h2>
      <p className="mt-1 text-sm text-fg-muted">
        They get an email with a link, choose a password and can send you
        invoices. They see only their own files.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <TextField
          label="Name"
          name="invite_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Company"
          name="invite_company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <TextField
          label="Email"
          name="invite_email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {(problem || error) && (
        <div className="mt-3">
          <Alert kind="error">
            {problem ?? (error as { message?: string }).message}
          </Alert>
        </div>
      )}
      {isSuccess && originalArgs && !problem && (
        <div className="mt-3">
          <Alert kind="success">
            Invitation sent to {originalArgs.email.trim()}. {invitedFirstName}{' '}
            sets a password from the email and lands on their own page.
          </Alert>
        </div>
      )}
      <div className="mt-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Sending…' : 'Send invitation'}
        </Button>
      </div>
    </form>
  );
}
