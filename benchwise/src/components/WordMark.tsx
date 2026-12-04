// The app's logo is its name: a large, bold word in the brand colours.
// No image, so there is nothing to license or replace.

import { APP_NAME } from '@/config/app';

const SIZES = {
  md: 'text-2xl',
  lg: 'text-4xl',
} as const;

export function WordMark({ size = 'md' }: { size?: keyof typeof SIZES }) {
  return (
    <span
      className={`${SIZES[size]} bg-linear-to-r from-brand to-accent bg-clip-text font-extrabold tracking-tight text-transparent`}
      data-testid="word-mark"
    >
      {APP_NAME}
    </span>
  );
}
