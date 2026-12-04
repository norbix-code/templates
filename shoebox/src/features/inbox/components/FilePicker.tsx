// A button that opens the system's file picker (or the phone's camera) and
// hands the chosen files on.

import { useRef } from 'react';
import { Button } from '@/components/ui';

export function FilePicker({
  label,
  onFiles,
  multiple,
  accept,
  capture,
  variant = 'primary',
  disabled,
  testId,
}: {
  label: string;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  /** Leave empty for invoices: see DropZone. */
  accept?: string;
  /** "environment" opens the back camera on a phone. */
  capture?: 'environment' | 'user';
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  testId?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant={variant}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        multiple={multiple}
        accept={accept}
        capture={capture}
        className="hidden"
        data-testid={testId}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ''; // the same file can be chosen again
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}
