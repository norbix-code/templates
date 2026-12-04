// Every word and number format the clinic pages show. Dates are Unix seconds
// and shown in UTC, the clinic's time (the demo data and the reminders use it).

import type { Condition, Species, VisitStatus } from './types';

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });

const dateFmt = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const dayFmt = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const longDayFmt = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });

/** 1796169600 → "2 Dec 2026"; empty for no date. */
export function formatDate(seconds?: number | null): string {
  return seconds ? dateFmt.format(seconds * 1000) : '';
}

/** → "Wed 2 Dec". */
export function formatDay(seconds: number): string {
  return dayFmt.format(seconds * 1000);
}

/** → "Wednesday 2 December". */
export function formatLongDay(seconds: number): string {
  return longDayFmt.format(seconds * 1000);
}

/** → "10:30". */
export function formatTime(seconds: number): string {
  return timeFmt.format(seconds * 1000);
}

/** A pet's age on a day, in words: "4 years", "8 months". */
export function ageText(birth: number | undefined, now: number): string {
  if (!birth) return '';
  const b = new Date(birth * 1000);
  const n = new Date(now * 1000);
  let months =
    (n.getUTCFullYear() - b.getUTCFullYear()) * 12 +
    (n.getUTCMonth() - b.getUTCMonth());
  if (n.getUTCDate() < b.getUTCDate()) months -= 1;
  if (months < 12)
    return `${Math.max(months, 0)} month${months === 1 ? '' : 's'}`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? '' : 's'}`;
}

/** "in 7 days", "tomorrow", "today", "3 days ago". */
export function relativeDays(seconds: number, now: number): string {
  const day = 86400;
  const diff = Math.floor(seconds / day) - Math.floor(now / day);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

export const CONDITION_LABEL: Record<Condition, string> = {
  sensitive_stomach: 'Sensitive stomach',
  skin_allergy: 'Skin allergy',
  joint_care: 'Joint care',
  dental_care: 'Dental care',
  weight_control: 'Weight control',
  senior: 'Senior',
  kidney_care: 'Kidney care',
};

/** The words an offer text uses: "a sensitive stomach". */
export const CONDITION_NEED: Record<Condition, string> = {
  sensitive_stomach: 'a sensitive stomach',
  skin_allergy: 'sensitive skin',
  joint_care: 'stiff joints',
  dental_care: 'teeth that need care',
  weight_control: 'a few extra pounds',
  senior: 'a few more birthdays behind them',
  kidney_care: 'kidneys that need care',
};

export const SPECIES_LABEL: Record<Species, string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
};

export const STATUS_LABEL: Record<VisitStatus, string> = {
  booked: 'Booked',
  done: 'Done',
  cancelled: 'Cancelled',
  no_show: 'Did not come',
};

export function ownerName(o: {
  first_name: string;
  last_name: string;
}): string {
  return `${o.first_name} ${o.last_name}`;
}

export function money(price?: { value: number; currency: string }): string {
  if (!price) return '';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: price.currency || 'USD',
  }).format(price.value);
}
