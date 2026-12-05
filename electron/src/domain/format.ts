// Small display helpers shared by the browser and the server. Numbers and
// dates follow the shop's current language (set by the store on change).

let locale = 'lt-LT';
export function setFormatLanguage(lang: 'lt' | 'en') {
  locale = lang === 'lt' ? 'lt-LT' : 'en-IE';
}

/** 2490 → "24,90 €" (Lithuanian) or "€24.90" (English) */
export const money = (cents: number) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(
    cents / 100,
  );

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export const statusLabel: Record<string, string> = {
  'awaiting-payment': 'Awaiting payment',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

export const levelLabel: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};
