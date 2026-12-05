// LT | EN. The choice stays in this browser, and on the account when signed in.

import { LANGS } from '../i18n.ts';
import { useStore } from '../store.tsx';

export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useStore();
  return (
    <div
      className={`flex items-center rounded-full border border-border-token p-0.5 text-xs font-semibold ${className}`}
      role="group"
      aria-label="Language / Kalba"
    >
      {LANGS.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 uppercase ${lang === l ? 'bg-ink text-white' : 'text-fg-muted hover:text-ink'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
