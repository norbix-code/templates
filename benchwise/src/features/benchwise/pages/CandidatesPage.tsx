// Hannah's home: every CV that came in, strongest fit first, with the AI's
// summary and her own decision.

import { useMemo, useState } from 'react';
import { Alert, Spinner } from '@/components/ui';
import { useGetBenchwiseConfigQuery } from '@/services/portalApi';
import { useCvLinkMutation, useSetDecisionMutation } from '../api';
import { ApplicationDetail } from '../components/ApplicationDetail';
import {
  CareNote,
  DecisionChip,
  FitChip,
  Stat,
  StatusChip,
} from '../components/bits';
import { useApplications, useInterviews, useProjects } from '../hooks';
import { formatDate } from '../text';
import type { Application } from '../types';

export function CandidatesPage({
  firstName,
  canDecide = true,
}: {
  firstName: string;
  /** False for the live demo's viewer: Norbix refuses the write anyway. */
  canDecide?: boolean;
}) {
  const { applications, isLoading, isError } = useApplications();
  const { projects } = useProjects();
  const { interviews } = useInterviews();
  const config = useGetBenchwiseConfigQuery();
  const [projectId, setProjectId] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [setDecision, decision] = useSetDecisionMutation();
  const [cvLink] = useCvLinkMutation();

  const byId = useMemo(
    () => new Map(projects.map((p) => [p._id, p])),
    [projects],
  );
  const shown = applications.filter(
    (a) => projectId === 'all' || a.best_project === projectId,
  );
  const open = applications.find((a) => a._id === openId) ?? null;
  // The week starts when the page opens; good enough for a counter.
  const [weekAgo] = useState(() => Date.now() / 1000 - 7 * 86400);

  const openCv = async (app: Application) => {
    const fileId = app.cv?.[0];
    const filesIntegrationId = config.data?.filesIntegrationId;
    if (!fileId || !filesIntegrationId) return;
    const url = await cvLink({ filesIntegrationId, fileId }).unwrap();
    if (url) window.open(url, '_blank', 'noopener');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-fg">Hi {firstName}</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Every CV is read against the upcoming projects. You decide who to talk
          to.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="CVs this week"
          value={
            applications.filter((a) => (a.received_at ?? 0) > weekAgo).length
          }
        />
        <Stat
          label="Strong fits"
          value={applications.filter((a) => a.best_fit === 'strong').length}
          tone="good"
        />
        <Stat
          label="Waiting for a lead"
          value={interviews.filter((i) => i.status === 'proposed').length}
          tone="accent"
        />
        <Stat
          label="Interviews confirmed"
          value={interviews.filter((i) => i.status === 'confirmed').length}
          tone="good"
        />
      </div>

      <CareNote />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-fg-muted">Fits best:</span>
        {[{ _id: 'all', name: 'All projects' }, ...projects].map((p) => (
          <button
            key={p._id}
            type="button"
            onClick={() => setProjectId(p._id)}
            className={`rounded-full px-3 py-1 text-sm ${projectId === p._id ? 'bg-brand text-brand-fg' : 'bg-surface text-fg-muted ring-1 ring-inset ring-border-token'}`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {isError && (
        <Alert kind="error">The candidates could not be loaded.</Alert>
      )}
      {isLoading ? (
        <Spinner label="Loading the candidates…" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ul className="divide-y divide-border-token overflow-hidden rounded-token-lg border border-border-token bg-surface">
            {shown.length === 0 && (
              <li className="px-4 py-6 text-sm text-fg-muted">
                No CVs here yet.
              </li>
            )}
            {shown.map((a) => (
              <li key={a._id}>
                <button
                  type="button"
                  onClick={() => setOpenId(a._id)}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-app ${openId === a._id ? 'bg-brand/5' : ''}`}
                  data-testid="application-row"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-fg">
                      {a.candidate_name}
                    </span>
                    <span className="text-xs text-fg-subtle">
                      {formatDate(a.received_at)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusChip status={a.status} />
                    <FitChip fit={a.best_fit} />
                    {a.best_project &&
                      byId.get(a.best_project) &&
                      a.best_fit !== 'none' && (
                        <span className="text-xs text-fg-muted">
                          {byId.get(a.best_project)?.name}
                        </span>
                      )}
                    <DecisionChip decision={a.hr_decision} />
                  </div>
                  {a.summary && (
                    <p className="line-clamp-2 text-sm text-fg-muted">
                      {a.summary}
                    </p>
                  )}
                </button>
                {openId === a._id && (
                  <div className="border-t border-border-token p-4 lg:hidden">
                    <ApplicationDetail
                      app={a}
                      project={
                        a.best_project ? byId.get(a.best_project) : undefined
                      }
                      onOpenCv={() => void openCv(a)}
                      onDecide={
                        canDecide
                          ? (d, note) =>
                              void setDecision({ id: a._id, decision: d, note })
                          : undefined
                      }
                      deciding={decision.isLoading}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="hidden lg:block">
            {open ? (
              <div className="sticky top-6 rounded-token-lg border border-border-token bg-surface p-5 shadow-xs">
                <ApplicationDetail
                  key={open._id}
                  app={open}
                  project={
                    open.best_project ? byId.get(open.best_project) : undefined
                  }
                  onOpenCv={() => void openCv(open)}
                  onDecide={
                    canDecide
                      ? (d, note) =>
                          void setDecision({ id: open._id, decision: d, note })
                      : undefined
                  }
                  deciding={decision.isLoading}
                />
              </div>
            ) : (
              <p className="rounded-token-lg border border-dashed border-border-token p-6 text-sm text-fg-muted">
                Pick a candidate to read the summary.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
