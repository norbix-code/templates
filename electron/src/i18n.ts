// Two languages: English (the first a visitor sees) and Lithuanian. The English text is the
// key; src/i18n.lt.ts holds the Lithuanian for each. `{name}` in a text is
// filled from the values passed in.
//
// Where the choice is kept: in this browser (localStorage), and on the
// customer's account (Norbix Membership, userGeneralInfo.language) when
// signed in, so it follows them to another device.

import { LT } from './i18n.lt.ts';

export type Lang = 'lt' | 'en';
export const LANGS: Lang[] = ['en', 'lt'];
export const DEFAULT_LANG: Lang = 'en';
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

/**
 * A count with its noun in the right form: "1 product", "2 products";
 * Lithuanian has three: 1 prekė, 2 prekės, 10 prekių (21 prekė, 12 prekių).
 */
export function countOf(
  lang: Lang,
  n: number,
  en: [one: string, other: string],
  lt: [one: string, few: string, many: string],
): string {
  if (lang === 'en') return `${n} ${n === 1 ? en[0] : en[1]}`;
  const last = n % 10;
  const tens = n % 100;
  const form =
    last === 1 && tens !== 11
      ? lt[0]
      : last >= 2 && last <= 9 && (tens < 12 || tens > 19)
        ? lt[1]
        : lt[2];
  return `${n} ${form}`;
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

/** countOf() in the shop's current language. */
export const tn = (
  n: number,
  en: [string, string],
  lt: [string, string, string],
) => countOf(current, n, en, lt);

/** The nouns the pages count. */
export const NOUNS = {
  product: [
    ['product', 'products'],
    ['prekė', 'prekės', 'prekių'],
  ],
  /** "Show 3 products" (Lithuanian: accusative, rodyti 1 prekę / 3 prekes). */
  productShown: [
    ['product', 'products'],
    ['prekę', 'prekes', 'prekių'],
  ],
  item: [
    ['item', 'items'],
    ['prekė', 'prekės', 'prekių'],
  ],
  part: [
    ['part', 'parts'],
    ['dalis', 'dalys', 'dalių'],
  ],
  build: [
    ['build', 'builds'],
    ['projektas', 'projektai', 'projektų'],
  ],
  box: [
    ['box', 'boxes'],
    ['rinkinys', 'rinkiniai', 'rinkinių'],
  ],
} satisfies Record<string, [[string, string], [string, string, string]]>;
