// Offers: pick a product, see the pets that need it and their owners, and
// send one text. Only owners who said yes get it: Norbix keeps their answer
// (marketing preferences) and leaves out the others. The results below are
// Norbix's own counts for each text sent.

import { useState } from 'react';
import { Alert, Button, Card } from '@/components/ui';
import { useGetClinicConfigQuery } from '@/services/portalApi';
import { Chip, NeedChips, PetAvatar } from '../components/bits';
import { useOfferCampaignsQuery, useSendOfferMutation } from '../api/clinicApi';
import { useClinic } from '../hooks/useClinic';
import { usePeople } from '../hooks/usePeople';
import { offerAudience } from '../rules/clinic';
import { CONDITION_NEED, formatDate, money, ownerName } from '../text';
import type { Product } from '../types';

/** The words of the template "New in the clinic" (norbix/templates.json), for the preview. */
const offerText = (product: string, need: string) =>
  `Pawbook Vet Clinic: we now stock ${product}, made for pets with ${need}. Ask us about it at your next visit. Reply STOP to opt out.`;

export function OffersPage({ canSend }: { canSend: boolean }) {
  const { data, owners } = useClinic();
  const config = useGetClinicConfigQuery();
  const people = usePeople();
  const templateId = config.data?.offerTemplateId ?? '';
  const campaigns = useOfferCampaignsQuery(
    { templateId },
    { skip: !templateId || !canSend, pollingInterval: 4000 },
  );
  const [send, sending] = useSendOfferMutation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [sentId, setSentId] = useState('');
  const [error, setError] = useState('');
  if (!data || !people.data) return null;

  const products = [...data.products].sort(
    (a, b) => (b.in_stock_since ?? 0) - (a.in_stock_since ?? 0),
  );
  const product: Product | undefined =
    products.find((p) => p._id === chosenId) ?? products[0];
  const audience = product
    ? offerAudience(product, data.pets, data.owners, people.data)
    : null;
  const need = product?.for_conditions?.[0];
  const needWords = need ? CONDITION_NEED[need] : 'special needs';

  const sendOffer = async () => {
    if (!product || !audience) return;
    setError('');
    try {
      const id = await send({
        smsIntegrationId: config.data?.smsIntegrationId ?? '',
        templateId,
        productName: product.name,
        need: needWords,
        // Every matching owner: Norbix itself leaves out those who said no.
        recipients: audience.owners
          .map((o) => o.login)
          .filter(Boolean) as string[],
      }).unwrap();
      setSentId(id);
    } catch (err) {
      setError(
        (err as { message?: string }).message ?? 'The text could not be sent.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-fg">Offers</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Only the owners of pets that need it, and only those who said yes to
          offers.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {products.map((p) => (
          <button
            key={p._id}
            type="button"
            onClick={() => {
              setChosenId(p._id);
              setSentId('');
            }}
            className={`rounded-token px-3 py-2 text-left text-sm ring-1 ring-inset ${
              p._id === product?._id
                ? 'bg-brand text-white ring-brand'
                : 'bg-surface text-fg ring-border-token hover:bg-app'
            }`}
          >
            <span className="block font-medium">{p.name}</span>
            <span className="block text-xs opacity-80">{money(p.price)}</span>
          </button>
        ))}
      </div>

      {product && audience && (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-fg">{product.name}</h2>
              <p className="text-sm text-fg-muted">{product.description}</p>
              <div className="mt-2 flex items-center gap-2 text-xs text-fg-muted">
                For pets that need: <NeedChips needs={product.for_conditions} />
              </div>
            </div>
            <span className="text-xs text-fg-subtle">
              In stock since {formatDate(product.in_stock_since)}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <Count n={audience.pets.length} label="pets need it" />
            <Count n={audience.owners.length} label="owners" />
            <Count n={audience.yes.length} label="said yes to offers" strong />
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">
                Gets the text
              </h3>
              <ul className="space-y-1.5">
                {audience.yes.map((o) => (
                  <OwnerLine
                    key={o._id}
                    name={ownerName(o)}
                    pets={audience.pets.filter((p) => p.pet_owner === o._id)}
                  />
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">
                Said no: Norbix leaves them out
              </h3>
              <ul className="space-y-1.5 opacity-70">
                {audience.no.map((o) => (
                  <OwnerLine
                    key={o._id}
                    name={ownerName(o)}
                    pets={audience.pets.filter((p) => p.pet_owner === o._id)}
                  />
                ))}
                {audience.no.length === 0 && (
                  <li className="text-sm text-fg-muted">Nobody</li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-5 rounded-token bg-app p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
              The text
            </p>
            <p className="mt-1 text-sm text-fg">
              {offerText(product.name, needWords)}
            </p>
          </div>

          {error && (
            <div className="mt-4">
              <Alert kind="error">{error}</Alert>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              onClick={() => void sendOffer()}
              disabled={
                !canSend || sending.isLoading || audience.owners.length === 0
              }
            >
              {sending.isLoading
                ? 'Sending…'
                : `Send to ${audience.yes.length} owners`}
            </Button>
            {sentId && <Chip tone="good">Sent to Norbix: {sentId}</Chip>}
            {!canSend && (
              <span className="text-sm text-fg-muted">
                Sending is for the clinic&apos;s reception. In the live demo no
                text goes out.
              </span>
            )}
          </div>
        </Card>
      )}

      {canSend && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-fg">Texts sent</h2>
          <Card className="p-0! overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-app text-left text-xs uppercase tracking-wide text-fg-subtle">
                <tr>
                  <th className="px-4 py-2 font-medium">When</th>
                  <th className="px-4 py-2 font-medium">Product</th>
                  <th className="px-4 py-2 text-right font-medium">Sent</th>
                  <th className="px-4 py-2 text-right font-medium">Said no</th>
                  <th className="px-4 py-2 font-medium">Norbix campaign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-token">
                {(campaigns.data ?? []).map((c) => (
                  <tr
                    key={c.id}
                    className={c.id === sentId ? 'bg-brand/5' : ''}
                  >
                    <td className="px-4 py-2 whitespace-nowrap">
                      {new Date(c.createdOn).toLocaleString('en-GB', {
                        timeZone: 'UTC',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-2">{c.productName}</td>
                    <td className="px-4 py-2 text-right font-semibold text-success-fg">
                      {c.sent}
                    </td>
                    <td className="px-4 py-2 text-right text-fg-muted">
                      {c.blocked}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-fg-muted">
                      {c.id}
                    </td>
                  </tr>
                ))}
                {campaigns.data?.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-3 text-fg-muted">
                      No offer sent yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </section>
      )}
      {owners.size === 0 && <Alert kind="info">No owners yet.</Alert>}
    </div>
  );
}

function Count({
  n,
  label,
  strong,
}: {
  n: number;
  label: string;
  strong?: boolean;
}) {
  return (
    <div className={`rounded-token p-3 ${strong ? 'bg-brand/10' : 'bg-app'}`}>
      <p className={`text-2xl font-bold ${strong ? 'text-brand' : 'text-fg'}`}>
        {n}
      </p>
      <p className="text-xs text-fg-muted">{label}</p>
    </div>
  );
}

function OwnerLine({
  name,
  pets,
}: {
  name: string;
  pets: { _id: string; name: string; species: 'dog' | 'cat' | 'rabbit' }[];
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="font-medium text-fg">{name}</span>
      {pets.map((p) => (
        <span
          key={p._id}
          className="flex items-center gap-1 text-xs text-fg-muted"
        >
          <PetAvatar pet={p} size="sm" />
          {p.name}
        </span>
      ))}
    </li>
  );
}
