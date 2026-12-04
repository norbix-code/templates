// The upcoming projects with the skills and dates the leads described, and
// who the AI matched to each. Hannah sees every match; a lead sees the
// candidates matched to their own projects (from /api/lead/candidates).
// A lead adds a project here.

import { useMemo, useState } from 'react';
import { Alert, Button, Spinner, TextField } from '@/components/ui';
import { useGetLeadViewQuery } from '@/services/portalApi';
import { useSaveProjectMutation } from '../api';
import { FitChip, Skills } from '../components/bits';
import { useApplications, useLeadNames, useProjects, type Who } from '../hooks';
import {
  dayToSeconds,
  formatDate,
  matchesFor,
  splitSkills,
  startsIn,
} from '../text';
import type { Application, Project } from '../types';

export function ProjectsPage({ who }: { who: Who }) {
  const isHr = who.role === 'hr';
  const { projects, isLoading } = useProjects();
  const all = useApplications(!isHr);
  const lead = useGetLeadViewQuery(undefined, {
    skip: isHr,
    pollingInterval: 20000,
  });
  const leadNames = useLeadNames();
  const [adding, setAdding] = useState(false);

  const applications: Application[] = isHr
    ? all.applications
    : (lead.data?.applications ?? []);
  const mine = useMemo(
    () => new Set((lead.data?.projects ?? []).map((p) => p._id)),
    [lead.data],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-fg">Upcoming projects</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {isHr
              ? 'What the project leads described. Every new CV is read against these.'
              : `Hi ${who.firstName}. Describe what is coming; matching CVs show up under your projects.`}
          </p>
        </div>
        {/* Leads describe their projects; Hannah reads them. */}
        {!isHr && (
          <Button onClick={() => setAdding((v) => !v)}>
            {adding ? 'Close' : 'Add a project'}
          </Button>
        )}
      </div>

      {adding && (
        <ProjectForm lead={who.userId} onDone={() => setAdding(false)} />
      )}

      {isLoading ? (
        <Spinner label="Loading the projects…" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <ProjectCard
              key={p._id}
              project={p}
              leadName={p.lead ? leadNames[p.lead] : undefined}
              applications={applications}
              showMatches={isHr || mine.has(p._id)}
              isMine={mine.has(p._id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectCard({
  project: p,
  leadName,
  applications,
  showMatches,
  isMine,
}: {
  project: Project;
  leadName?: string;
  applications: Application[];
  showMatches: boolean;
  isMine: boolean;
}) {
  const counts = matchesFor(p, applications);
  const top = applications
    .filter(
      (a) =>
        a.best_project === p._id &&
        (a.best_fit === 'strong' || a.best_fit === 'possible'),
    )
    .slice(0, 4);
  return (
    <article
      className={`flex flex-col gap-3 rounded-token-lg border bg-surface p-5 shadow-xs ${isMine ? 'border-brand/50' : 'border-border-token'}`}
      data-testid="project-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-fg">{p.name}</h2>
          <p className="text-sm text-fg-muted">{p.client}</p>
        </div>
        {p.stage === 'signed' && (
          <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            Signed
          </span>
        )}
      </div>
      <p className="text-sm text-fg">{p.summary}</p>
      <Skills skills={p.skills} />
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-fg-subtle">Starts</dt>
          <dd className="font-medium text-fg">{formatDate(p.start_date)}</dd>
          <dd className="text-xs text-fg-muted">{startsIn(p.start_date)}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-subtle">People</dt>
          <dd className="font-medium text-fg">{p.people_needed ?? '–'}</dd>
          <dd className="text-xs text-fg-muted">
            {p.duration_weeks ? `${p.duration_weeks} weeks` : ''}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-fg-subtle">Lead</dt>
          <dd className="font-medium text-fg">{leadName ?? '–'}</dd>
        </div>
      </dl>
      {showMatches && (
        <div className="border-t border-border-token pt-3">
          <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
            <FitChip fit="strong" />{' '}
            <span className="self-center text-fg-muted">{counts.strong}</span>
            <FitChip fit="possible" />{' '}
            <span className="self-center text-fg-muted">{counts.possible}</span>
          </div>
          {top.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {top.map((a) => (
                <li
                  key={a._id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate text-fg">{a.candidate_name}</span>
                  <FitChip fit={a.best_fit} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-fg-muted">No matching CVs yet.</p>
          )}
        </div>
      )}
    </article>
  );
}

function ProjectForm({ lead, onDone }: { lead: string; onDone: () => void }) {
  const [save, saving] = useSaveProjectMutation();
  const [form, setForm] = useState({
    name: '',
    client: '',
    summary: '',
    skills: '',
    start: '',
    weeks: '',
    people: '',
  });
  const [problem, setProblem] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    const start = dayToSeconds(form.start);
    const skills = splitSkills(form.skills);
    if (!form.name.trim()) return setProblem('Give the project a name.');
    if (!start) return setProblem('Pick the start date.');
    if (skills.length === 0) return setProblem('Name at least one skill.');
    setProblem(null);
    try {
      await save({
        lead,
        project: {
          name: form.name.trim(),
          client: form.client.trim(),
          summary: form.summary.trim(),
          skills,
          start_date: start,
          duration_weeks: Number(form.weeks) || undefined,
          people_needed: Number(form.people) || undefined,
        },
      }).unwrap();
      onDone();
    } catch {
      setProblem('The project could not be saved.');
    }
  };

  return (
    <div className="space-y-3 rounded-token-lg border border-border-token bg-surface p-5 shadow-xs">
      <div className="grid gap-3 md:grid-cols-2">
        <TextField
          label="Project"
          value={form.name}
          name="project-name"
          onChange={set('name')}
        />
        <TextField
          label="Client"
          value={form.client}
          name="project-client"
          onChange={set('client')}
        />
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium text-fg">
        What the project is
        <textarea
          className="rounded-token border border-border-token px-3 py-2 text-sm font-normal"
          rows={3}
          value={form.summary}
          onChange={set('summary')}
        />
      </label>
      <TextField
        label="Skills needed (comma separated)"
        value={form.skills}
        name="project-skills"
        onChange={set('skills')}
      />
      <div className="grid gap-3 md:grid-cols-3">
        <TextField
          label="Starts"
          type="date"
          value={form.start}
          name="project-start"
          onChange={set('start')}
        />
        <TextField
          label="Weeks"
          type="number"
          min={1}
          value={form.weeks}
          name="project-weeks"
          onChange={set('weeks')}
        />
        <TextField
          label="People needed"
          type="number"
          min={1}
          value={form.people}
          name="project-people"
          onChange={set('people')}
        />
      </div>
      {problem && <Alert kind="error">{problem}</Alert>}
      <Button onClick={() => void submit()} disabled={saving.isLoading}>
        Save the project
      </Button>
    </div>
  );
}
