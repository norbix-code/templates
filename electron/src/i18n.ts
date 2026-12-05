// Two languages: Lithuanian (default) and English. The English text is the
// key; src/i18n.lt.ts holds the Lithuanian for each. `{name}` in a text is
// filled from the values passed in.
//
// Where the choice is kept: in this browser (localStorage), and on the
// customer's account (Norbix Membership, userGeneralInfo.language) when
// signed in, so it follows them to another device.

import { LT } from './i18n.lt.ts';

export type Lang = 'lt' | 'en';
export const LANGS: Lang[] = ['lt', 'en'];
export const DEFAULT_LANG: Lang = 'lt';
export const LANG_KEY = 'electron-lang';

export const isLang = (v: unknown): v is Lang => v === 'lt' || v === 'en';

export function translate(
  lang: Lang,
  text: string,
  vars?: Record<string, string | number>,
): string {
  const s = lang === 'lt' ? (LT[text] ?? text) : text;
  return vars
    ? s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? ''))
    : s;
}

/** The language this browser chose last time (or the shop's default). */
export function storedLang(): Lang {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return isLang(v) ? v : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

// The language the pages are drawn in right now (the store sets it). The
// whole app is redrawn when it changes, so `t()` can read it directly.
let current: Lang = storedLang();
export const setCurrentLang = (lang: Lang) => {
  current = lang;
};
export const currentLang = () => current;

/** The text in the shop's current language. */
export const t = (text: string, vars?: Record<string, string | number>) =>
  translate(current, text, vars);
