// The Benchwise records as Norbix stores them (norbix/schemas.py writes the
// schemas). Dates are unix seconds. A field the AI step fills is marked "AI".

export const COLLECTIONS = {
  projects: 'projects',
  candidates: 'candidates',
  applications: 'applications',
  interviews: 'interviews',
} as const;
export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

interface RecordMeta {
  _id: string;
  _meta?: { createdOn?: number; responsibleUserId?: string };
}

export type ProjectStage = 'upcoming' | 'signed' | 'staffed' | 'closed';

export interface Project extends RecordMeta {
  name: string;
  client?: string;
  summary?: string;
  skills?: string[];
  start_date?: number;
  duration_weeks?: number;
  people_needed?: number;
  /** The project lead (usr_…). */
  lead?: string;
  stage?: ProjectStage;
}

export type ApplicationStatus =
  | 'received'
  | 'reading'
  | 'summarised'
  | 'interview_proposed'
  | 'interview_confirmed'
  | 'read_failed';

export type Fit = 'strong' | 'possible' | 'weak' | 'none';

/** Only a person sets it. The workflow never does. */
export type HrDecision = 'open' | 'shortlisted' | 'keep_on_file' | 'not_now';

export interface Application extends RecordMeta {
  candidate?: string;
  candidate_name: string;
  candidate_email: string;
  cv?: string[];
  cv_file_name?: string;
  message?: string;
  received_at?: number;
  status: ApplicationStatus;
  /** AI */
  summary?: string;
  /** AI */
  years_experience?: number | null;
  /** AI */
  skills?: string[];
  /** AI: the project id the model named, checked by the workflow. */
  best_project?: string | null;
  /** AI */
  best_fit?: Fit;
  /** AI */
  fit_reasons?: string;
  /** AI */
  missing?: string;
  /** AI: one line per upcoming project. */
  other_fits?: string;
  read_error?: string | null;
  hr_decision?: HrDecision;
  hr_note?: string;
}

export type InterviewStatus =
  'proposed' | 'confirmed' | 'declined' | 'expired' | 'done';

export interface Interview extends RecordMeta {
  application?: string;
  project?: string;
  candidate_name?: string;
  candidate_email?: string;
  project_name?: string;
  lead?: string;
  starts_at?: number;
  starts_text?: string;
  status: InterviewStatus;
  reminder_sent?: boolean;
  run_id?: string;
}

/** What the careers form sends (app/api/careers/route.ts checks it again). */
export interface CareersForm {
  name: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  note: string;
  keepCv: boolean;
}

/** A project as the public careers page shows it: no lead, no client. */
export interface PublicProject {
  name: string;
  skills: string[];
  start_date?: number;
}
