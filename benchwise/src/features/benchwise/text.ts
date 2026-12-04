// Every sentence and format a person reads about a candidate or a project.
// Plain functions, tested in text.test.ts.

import type {
  Application,
  ApplicationStatus,
  CareersForm,
  Fit,
  HrDecision,
  InterviewStatus,
  Project,
} from './types';

/** Said on every screen that shows an AI summary. */
export const CARE_NOTE =
  'The AI only reads the CV and suggests a fit. People decide: nobody is invited, chosen or turned down by the AI alone.';

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  received: 'Received',
  reading: 'Being read',
  summarised: 'Summary ready',
  interview_proposed: 'Interview proposed',
  interview_confirmed: 'Interview confirmed',
  read_failed: 'Could not be read',
};

export const FIT_LABEL: Record<Fit, string> = {
  strong: 'Strong fit',
  possible: 'Possible fit',
  weak: 'Weak fit',
  none: 'No fit yet',
};

export const DECISION_LABEL: Record<HrDecision, string> = {
  open: 'Not decided',
  shortlisted: 'Shortlisted',
  keep_on_file: 'Keep on file',
  not_now: 'Not now',
};

export const INTERVIEW_LABEL: Record<InterviewStatus, string> = {
  proposed: 'Waits for the lead',
  confirmed: 'Confirmed',
  declined: 'Lead said no',
  expired: 'No answer',
  done: 'Done',
};

const FIT_ORDER: Record<Fit, number> = {
  strong: 0,
  possible: 1,
  weak: 2,
  none: 3,
};

/** True while the workflow is still working on the CV. */
export function isOnItsWay(status: ApplicationStatus): boolean {
  return status === 'received' || status === 'reading';
}

/** Strongest fit first, then newest. Applications still being read go on top. */
export function byFitThenNewest(a: Application, b: Application): number {
  const wa = isOnItsWay(a.status) ? -1 : FIT_ORDER[a.best_fit ?? 'none'];
  const wb = isOnItsWay(b.status) ? -1 : FIT_ORDER[b.best_fit ?? 'none'];
  if (wa !== wb) return wa - wb;
  return (b.received_at ?? 0) - (a.received_at ?? 0);
}

/** "11 Jan 2027" from unix seconds; "–" when empty. */
export function formatDate(seconds?: number | null): string {
  if (!seconds) return '–';
  return new Date(seconds * 1000).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Amsterdam',
  });
}

/** "in 5 weeks", "in 3 days", "started" from unix seconds. */
export function startsIn(
  seconds: number | undefined,
  now = Date.now(),
): string {
  if (!seconds) return '';
  const days = Math.round((seconds * 1000 - now) / 86_400_000);
  if (days < 0) return 'started';
  if (days === 0) return 'today';
  if (days < 14) return `in ${days} day${days === 1 ? '' : 's'}`;
  return `in ${Math.round(days / 7)} weeks`;
}

/** The other projects as the AI wrote them, one line each. */
export function otherFitLines(text?: string): string[] {
  return (text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/** "React Native, TypeScript" → ["React Native", "TypeScript"]. */
export function splitSkills(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => {
      const key = s.toLowerCase();
      if (!s || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 12);
}

/** "2027-01-11" → unix seconds at noon UTC (so no time zone moves the day). */
export function dayToSeconds(day: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms = Date.parse(`${day}T12:00:00Z`);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

/** How many applications fit a project, by fit. */
export function matchesFor(
  project: Project,
  applications: Application[],
): Record<Fit, number> {
  const out: Record<Fit, number> = { strong: 0, possible: 0, weak: 0, none: 0 };
  for (const a of applications) {
    if (a.best_project === project._id && a.best_fit) out[a.best_fit] += 1;
  }
  return out;
}

export const CV_MAX_BYTES = 5 * 1024 * 1024;
const CV_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

/** Why a CV file cannot be sent, or null when it can. */
export function cvFileProblem(file: {
  name: string;
  size: number;
  type: string;
}): string | null {
  const isDocx = file.name.toLowerCase().endsWith('.docx');
  const isPdf = file.name.toLowerCase().endsWith('.pdf');
  if (!CV_TYPES.includes(file.type) && !isDocx && !isPdf) {
    return 'Please send your CV as a PDF or a Word (.docx) file.';
  }
  if (file.size > CV_MAX_BYTES) return 'The file is larger than 5 MB.';
  if (file.size === 0) return 'The file is empty.';
  return null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The first thing wrong with the careers form, or null when it can be sent. */
export function careersFormProblem(form: CareersForm): string | null {
  if (form.name.trim().length < 2) return 'Please write your name.';
  if (!EMAIL.test(form.email.trim()))
    return 'Please write a valid email address.';
  if (form.phone && !/^\+?[0-9 ()-]{6,20}$/.test(form.phone.trim())) {
    return 'The phone number has characters we cannot use.';
  }
  if (form.note.length > 2000)
    return 'The note is longer than 2,000 characters.';
  return null;
}
