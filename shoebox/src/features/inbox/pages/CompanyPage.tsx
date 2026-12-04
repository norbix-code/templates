// The client's "Your company" page: what Mia knows about their business.
// Each client owns one row of `client_profiles`; Mia reads it on her client list.

import { useState } from 'react';
import { Alert, Button, Spinner, TextField } from '@/components/ui';
import { useAppSelector } from '@/app/hooks';
import { selectUserId } from '@/features/auth/slice';
import { useOwnProfileQuery, useSaveProfileMutation } from '../api/inboxApi';
import { SectionTitle } from '../components/StatusChip';
import type { ClientProfile } from '../types';

const EMPTY: ClientProfile = {
  company_name: '',
  contact_name: '',
  phone: '',
  tax_id: '',
  address: '',
};

export function CompanyPage() {
  const { data: profile, isLoading, error } = useOwnProfileQuery();

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-fg">Your company</h1>
        <p className="mt-1 text-sm text-fg-muted">
          What Mia knows about your business. She checks invoices against it.
        </p>
      </div>
      <section
        className="rounded-token-lg border border-border-token bg-surface p-5"
        data-testid="profile-card"
      >
        {isLoading ? (
          <Spinner label="Loading your details…" />
        ) : error ? (
          <Alert kind="error">{(error as { message?: string }).message}</Alert>
        ) : (
          // re-mounts with the saved row, so the form starts from it
          <ProfileCard key={profile?._id ?? 'new'} saved={profile ?? null} />
        )}
      </section>
    </>
  );
}

function ProfileCard({ saved }: { saved: ClientProfile | null }) {
  const userId = useAppSelector(selectUserId) ?? '';
  const [editing, setEditing] = useState(!saved);
  const [draft, setDraft] = useState<ClientProfile>(saved ?? EMPTY);
  const [save, { isLoading, error }] = useSaveProfileMutation();
  const [missingName, setMissingName] = useState(false);

  const set = (field: keyof ClientProfile) => (value: string) =>
    setDraft((d) => ({ ...d, [field]: value }));

  const submit = async () => {
    if (!draft.company_name.trim()) {
      setMissingName(true);
      return;
    }
    setMissingName(false);
    const result = await save({ profile: draft, userId });
    if (!('error' in result)) setEditing(false);
  };

  if (!editing && saved) {
    return (
      <>
        <div className="flex items-baseline justify-between gap-3">
          <SectionTitle>Your company</SectionTitle>
          <button
            type="button"
            className="text-sm font-medium text-brand hover:underline"
            onClick={() => setEditing(true)}
          >
            Change
          </button>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Item label="Company" value={saved.company_name} />
          <Item label="Contact" value={saved.contact_name} />
          <Item label="VAT / tax id" value={saved.tax_id} />
          <Item label="Phone" value={saved.phone} />
          <Item label="Address" value={saved.address} />
        </dl>
      </>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <SectionTitle>Your company</SectionTitle>
        {!saved && (
          <p className="text-sm text-fg-muted">
            Tell Mia who you are. She uses it to check that an invoice is made
            out to you.
          </p>
        )}
      </div>
      <TextField
        label="Company name"
        name="company_name"
        value={draft.company_name}
        onChange={(e) => set('company_name')(e.target.value)}
      />
      <TextField
        label="Contact person"
        name="contact_name"
        value={draft.contact_name ?? ''}
        onChange={(e) => set('contact_name')(e.target.value)}
      />
      <TextField
        label="VAT / tax id (if you have one)"
        name="tax_id"
        value={draft.tax_id ?? ''}
        onChange={(e) => set('tax_id')(e.target.value)}
      />
      <TextField
        label="Phone"
        name="phone"
        value={draft.phone ?? ''}
        onChange={(e) => set('phone')(e.target.value)}
      />
      <div className="sm:col-span-2">
        <TextField
          label="Address"
          name="address"
          value={draft.address ?? ''}
          onChange={(e) => set('address')(e.target.value)}
        />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button disabled={isLoading} onClick={() => void submit()}>
          {isLoading ? 'Saving…' : 'Save'}
        </Button>
        {saved && (
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(saved);
              setEditing(false);
            }}
          >
            Cancel
          </Button>
        )}
      </div>
      {(missingName || error) && (
        <div className="sm:col-span-2">
          <Alert kind="error">
            {missingName
              ? 'Please write your company name.'
              : (error as { message?: string }).message}
          </Alert>
        </div>
      )}
    </div>
  );
}

function Item({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="text-fg">{value || '—'}</dd>
    </div>
  );
}
