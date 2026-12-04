// A card's photos (opened with short signed links from Norbix Files) and the
// button that adds one (on a phone it opens the camera).

import { useRef, useState } from 'react';
import { Spinner } from '@/components/ui';
import { useAddPhotoMutation, usePhotoLinkQuery } from '../api/boardApi';
import type { Card } from '../types';

function Photo({
  fileId,
  filesIntegrationId,
}: {
  fileId: string;
  filesIntegrationId: string;
}) {
  const link = usePhotoLinkQuery({ filesIntegrationId, fileId });
  if (link.isLoading)
    return <div className="h-24 w-24 animate-pulse rounded-token bg-app" />;
  if (!link.data)
    return (
      <div className="flex h-24 w-24 items-center justify-center rounded-token bg-app text-center text-[11px] text-fg-subtle">
        Photo not available
      </div>
    );
  return (
    <a href={link.data} target="_blank" rel="noreferrer">
      <img
        src={link.data}
        alt="Photo of the job"
        className="h-24 w-24 rounded-token object-cover ring-1 ring-border-token"
      />
    </a>
  );
}

export function Photos({
  card,
  filesIntegrationId,
  userId,
  canAdd,
}: {
  card: Card;
  filesIntegrationId: string | null;
  userId: string;
  canAdd: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [addPhoto, adding] = useAddPhotoMutation();
  const [problem, setProblem] = useState<string | null>(null);
  const photos = card.photos ?? [];

  const onPick = async (files: FileList | null) => {
    setProblem(null);
    if (!files?.length || !filesIntegrationId) return;
    for (const file of Array.from(files)) {
      try {
        await addPhoto({ card, file, filesIntegrationId, userId }).unwrap();
      } catch (e) {
        setProblem(
          (e as { message?: string }).message ??
            'The photo could not be added.',
        );
      }
    }
    if (input.current) input.current.value = '';
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {filesIntegrationId &&
          photos.map((id) => (
            <Photo
              key={id}
              fileId={id}
              filesIntegrationId={filesIntegrationId}
            />
          ))}
        {photos.length === 0 && !canAdd && (
          <p className="text-sm text-fg-subtle">No photos yet.</p>
        )}
      </div>
      {canAdd && (
        <div className="mt-3">
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            data-testid="photo-input"
            onChange={(e) => void onPick(e.target.files)}
          />
          <button
            type="button"
            disabled={adding.isLoading || !filesIntegrationId}
            onClick={() => input.current?.click()}
            className="inline-flex items-center gap-2 rounded-token bg-surface px-3 py-2 text-sm font-medium text-fg ring-1 ring-inset ring-border-token hover:bg-app disabled:opacity-50"
          >
            📷 Add a photo
          </button>
          {adding.isLoading && (
            <div className="mt-2">
              <Spinner label="Adding the photo…" />
            </div>
          )}
          {problem && <p className="mt-2 text-sm text-error-fg">{problem}</p>}
        </div>
      )}
    </div>
  );
}
