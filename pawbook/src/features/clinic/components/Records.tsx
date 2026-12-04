// A pet's records: lab results, X-rays, certificates. Stored in Norbix Files
// (the clinic's private bucket); a click opens a link that works for 5 minutes.

import { useRef, useState } from 'react';
import { Alert, Button, Card } from '@/components/ui';
import { useGetClinicConfigQuery } from '@/services/portalApi';
import {
  useAddRecordMutation,
  useFileLinkMutation,
  useRecordNamesQuery,
} from '../api/clinicApi';
import { recordFileProblem } from '../api/files';
import type { Pet } from '../types';

export function Records({ pet }: { pet: Pet }) {
  const config = useGetClinicConfigQuery();
  const filesIntegrationId = config.data?.filesIntegrationId ?? '';
  const [add, adding] = useAddRecordMutation();
  const [link] = useFileLinkMutation();
  const ids = pet.records ?? [];
  const names = useRecordNamesQuery(
    { filesIntegrationId, ids },
    { skip: !filesIntegrationId || ids.length === 0 },
  );
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    const problem = recordFileProblem(file);
    if (problem) return setError(problem);
    try {
      await add({ pet, file, filesIntegrationId }).unwrap();
    } catch (err) {
      setError(
        (err as { message?: string }).message ?? 'The file could not be added.',
      );
    }
    if (input.current) input.current.value = '';
  };

  const open = async (fileId: string) => {
    const url = await link({ filesIntegrationId, fileId })
      .unwrap()
      .catch(() => null);
    if (url) window.open(url, '_blank', 'noopener');
    else setError('This file could not be opened.');
  };

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-fg">Records</h2>
        {filesIntegrationId && (
          <>
            <input
              ref={input}
              type="file"
              className="hidden"
              onChange={(e) => void upload(e.target.files?.[0])}
            />
            <Button
              variant="secondary"
              disabled={adding.isLoading}
              onClick={() => input.current?.click()}
            >
              {adding.isLoading ? 'Adding…' : 'Add a file'}
            </Button>
          </>
        )}
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Card className="p-3!">
        {pet.records?.length ? (
          <ul className="divide-y divide-border-token">
            {pet.records.map((fileId, i) => (
              <li key={fileId}>
                <button
                  type="button"
                  onClick={() => void open(fileId)}
                  className="w-full px-3 py-2 text-left text-sm text-brand hover:bg-app"
                >
                  {names.data?.[fileId] ?? `Record ${i + 1}`}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-2 text-sm text-fg-muted">
            No files yet. Add lab results, X-rays or a vaccination certificate.
          </p>
        )}
      </Card>
    </section>
  );
}
