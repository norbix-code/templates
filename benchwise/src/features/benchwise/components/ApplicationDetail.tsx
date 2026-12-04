// One application, opened: what the AI read (summary, skills, fit per
// project, what is missing), the CV, and — for Hannah — her own decision.
// The AI's part is labelled as a suggestion; the decision buttons are a
// person's.

import { useState } from 'react';
import { Button } from '@/components/ui';
import { DECISION_LABEL, formatDate, otherFitLines } from '../text';
import type { Application, HrDecision, Project } from '../types';
import { CareNote, DecisionChip, FitChip, Skills, StatusChip } from './bits';

const DECISIONS: HrDecision[] = ['shortlisted', 'keep_on_file', 'not_now'];

export function ApplicationDetail({
  app,
  project,
  onOpenCv,
  onDecide,
  deciding,
}: {
  app: Application;
  project?: Project;
  onOpenCv: () => void;
  /** Hannah only: her decision. A lead sees no buttons. */
  onDecide?: (decision: HrDecision, note: string) => void;
  deciding?: boolean;
}) {
  const [note, setNote] = useState(app.hr_note ?? '');
  return (
    <div className="space-y-4" data-testid="application-detail">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-fg">
            {app.candidate_name}
          </h2>
          <p className="text-sm text-fg-muted">
            {app.candidate_email} · CV received {formatDate(app.received_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusChip status={app.status} />
          <DecisionChip decision={app.hr_decision} />
        </div>
      </div>

      {app.message && (
        <blockquote className="border-l-4 border-border-token pl-3 text-sm italic text-fg-muted">
          “{app.message}”
        </blockquote>
      )}

      {app.status === 'read_failed' ? (
        <p className="rounded-token bg-error-bg px-3 py-2 text-sm text-error-fg">
          The CV could not be read. Open it yourself; the technical reason is
          kept on the record{app.read_error ? `: ${app.read_error}` : '.'}
        </p>
      ) : app.summary ? (
        <section className="space-y-3 rounded-token-lg border border-border-token bg-app/60 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-accent">
              AI summary
            </span>
            <FitChip fit={app.best_fit} />
            {project && app.best_fit !== 'none' && (
              <span className="text-sm text-fg">for {project.name}</span>
            )}
            {typeof app.years_experience === 'number' && (
              <span className="text-xs text-fg-muted">
                · {app.years_experience} years of experience
              </span>
            )}
          </div>
          <p className="text-sm text-fg">{app.summary}</p>
          <Skills skills={app.skills} />
          {app.fit_reasons && (
            <p className="text-sm">
              <span className="font-medium text-fg">Why it fits: </span>
              <span className="text-fg-muted">{app.fit_reasons}</span>
            </p>
          )}
          {app.missing && (
            <p className="text-sm">
              <span className="font-medium text-fg">What is missing: </span>
              <span className="text-fg-muted">{app.missing}</span>
            </p>
          )}
          {otherFitLines(app.other_fits).length > 0 && (
            <div>
              <div className="mb-1 text-sm font-medium text-fg">
                Against every upcoming project
              </div>
              <ul className="space-y-1 text-sm text-fg-muted">
                {otherFitLines(app.other_fits).map((line) => (
                  <li key={line}>• {line}</li>
                ))}
              </ul>
            </div>
          )}
          <CareNote />
        </section>
      ) : (
        <p className="text-sm text-fg-muted">
          The AI step has not read this CV yet.
        </p>
      )}

      <Button variant="secondary" onClick={onOpenCv}>
        Open the CV{app.cv_file_name ? ` (${app.cv_file_name})` : ''}
      </Button>

      {onDecide && (
        <section className="space-y-2 border-t border-border-token pt-4">
          <div className="text-sm font-medium text-fg">Your decision</div>
          <textarea
            className="w-full rounded-token border border-border-token bg-surface px-3 py-2 text-sm"
            rows={2}
            placeholder="A note for yourself (the lead does not see it)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {DECISIONS.map((d) => (
              <Button
                key={d}
                variant={app.hr_decision === d ? 'primary' : 'secondary'}
                disabled={deciding}
                onClick={() => onDecide(d, note)}
              >
                {DECISION_LABEL[d]}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
