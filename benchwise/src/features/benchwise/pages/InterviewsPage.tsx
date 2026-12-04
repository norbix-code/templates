// Interviews: the times the workflow proposed and the leads confirmed.
// A lead confirms or turns down a proposal here, the same as the one-click
// link in the email; then the workflow sends the candidate the invitation.

import { useMemo, useState } from 'react';
import { Alert, Button, Spinner } from '@/components/ui';
import {
  useGetBenchwiseConfigQuery,
  useGetLeadCvLinkMutation,
  useGetLeadViewQuery,
} from '@/services/portalApi';
import { useAnswerInterviewMutation } from '../api';
import { ApplicationDetail } from '../components/ApplicationDetail';
import { CareNote, InterviewChip } from '../components/bits';
import { useInterviews, useLeadNames, type Who } from '../hooks';
import type { Interview } from '../types';

export function InterviewsPage({ who }: { who: Who }) {
  const isHr = who.role === 'hr';
  const hr = useInterviews(!isHr);
  const lead = useGetLeadViewQuery(undefined, {
    skip: isHr,
    pollingInterval: 10000,
  });
  const config = useGetBenchwiseConfigQuery();
  const leadNames = useLeadNames();
  const [answer, answering] = useAnswerInterviewMutation();
  const [leadCv] = useGetLeadCvLinkMutation();
  const [openId, setOpenId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const interviews: Interview[] = useMemo(
    () =>
      [...(isHr ? hr.interviews : (lead.data?.interviews ?? []))].sort(
        (a, b) =>
          Number(b.status === 'proposed') - Number(a.status === 'proposed') ||
          (a.starts_at ?? 0) - (b.starts_at ?? 0),
      ),
    [isHr, hr.interviews, lead.data],
  );
  const apps = new Map((lead.data?.applications ?? []).map((a) => [a._id, a]));
  const loading = isHr ? hr.isLoading : lead.isLoading;

  const decide = async (i: Interview, decision: 'approved' | 'rejected') => {
    const workflowId = config.data?.triageWorkflowId;
    if (!workflowId || !i.application) return;
    setProblem(null);
    try {
      await answer({
        workflowId,
        applicationId: i.application,
        decision,
      }).unwrap();
    } catch {
      setProblem(
        'Your answer could not be sent. It may have been answered by the email link already.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-fg">Interviews</h1>
        <p className="mt-1 text-sm text-fg-muted">
          {isHr
            ? 'Proposed to the leads for strong matches, and the ones they confirmed.'
            : 'For a strong match, Benchwise proposes a time. Confirm it and the candidate gets the invitation.'}
        </p>
      </div>
      {problem && <Alert kind="error">{problem}</Alert>}
      {loading ? (
        <Spinner label="Loading the interviews…" />
      ) : interviews.length === 0 ? (
        <p className="text-sm text-fg-muted">No interviews yet.</p>
      ) : (
        <ul className="space-y-3">
          {interviews.map((i) => {
            const app = i.application ? apps.get(i.application) : undefined;
            return (
              <li
                key={i._id}
                className="rounded-token-lg border border-border-token bg-surface p-4 shadow-xs"
                data-testid="interview-row"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-fg">
                      {i.candidate_name}
                    </div>
                    <div className="text-sm text-fg-muted">
                      {i.project_name}
                      {isHr && i.lead && leadNames[i.lead]
                        ? ` · lead ${leadNames[i.lead]}`
                        : ''}
                    </div>
                    <div className="mt-1 text-sm font-medium text-fg">
                      {i.starts_text}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <InterviewChip status={i.status} />
                    {i.reminder_sent && (
                      <span className="text-xs text-fg-muted">
                        Reminder sent
                      </span>
                    )}
                  </div>
                </div>
                {!isHr && i.status === 'proposed' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      onClick={() => void decide(i, 'approved')}
                      disabled={answering.isLoading}
                    >
                      Confirm the interview
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void decide(i, 'rejected')}
                      disabled={answering.isLoading}
                    >
                      Not this candidate
                    </Button>
                    {app && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setOpenId(openId === i._id ? null : i._id)
                        }
                      >
                        {openId === i._id
                          ? 'Hide the summary'
                          : 'Read the summary'}
                      </Button>
                    )}
                  </div>
                )}
                {!isHr && openId === i._id && app && (
                  <div className="mt-4 border-t border-border-token pt-4">
                    <ApplicationDetail
                      app={app}
                      onOpenCv={async () => {
                        const { url } = await leadCv(app._id).unwrap();
                        if (url) window.open(url, '_blank', 'noopener');
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <CareNote />
    </div>
  );
}
