// The public careers page: no sign-in. A candidate sends a CV; the server
// route (app/api/careers) stores it in Norbix Files and adds the application,
// which starts the workflow "CV triage".

import { useRef, useState } from 'react';
import { Alert, Button, TextField } from '@/components/ui';
import { WordMark } from '@/components/WordMark';
import { COMPANY_NAME } from '@/config/app';
import {
  type DemoSample,
  useGetCareerProjectsQuery,
  useSendApplicationMutation,
} from '@/services/portalApi';
import { Skills } from '../components/bits';
import { careersFormProblem, cvFileProblem, formatDate } from '../text';
import type { CareersForm } from '../types';

const EMPTY: CareersForm = {
  name: '',
  email: '',
  phone: '',
  city: '',
  country: '',
  note: '',
  keepCv: true,
};

export function CareersPage() {
  const projects = useGetCareerProjectsQuery();
  const [send, sending] = useSendApplicationMutation();
  const [form, setForm] = useState<CareersForm>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const set = (k: keyof CareersForm) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const pick = (f: File | undefined) => {
    if (!f) return;
    const p = cvFileProblem(f);
    setProblem(p);
    setFile(p ? null : f);
  };

  const submit = async () => {
    const p = careersFormProblem(form) ?? (file ? null : 'Please add your CV.');
    setProblem(p);
    if (p || !file) return;
    const body = new FormData();
    for (const [k, v] of Object.entries(form)) body.set(k, String(v));
    body.set('cv', file);
    try {
      await send(body).unwrap();
      setSent(true);
    } catch (err) {
      const msg = (err as { data?: { error?: string } }).data?.error;
      setProblem(msg ?? 'Your CV could not be sent. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-app">
      <header className="bg-brand px-4 py-10 text-brand-fg md:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="text-sm font-medium uppercase tracking-wider opacity-80">
            Careers
          </div>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">
            {COMPANY_NAME}
          </h1>
          <p className="mt-2 max-w-2xl text-base opacity-90">
            We are a software company of about a hundred people in Utrecht. We
            hire for the projects we have signed or are about to sign. Send your
            CV once: we read it against every project that is coming.
          </p>
        </div>
      </header>

      <main className="mx-auto grid max-w-4xl gap-8 px-4 py-8 md:grid-cols-[1fr_1.2fr] md:px-8">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-fg">Coming up</h2>
          <ul className="space-y-3">
            {(projects.data?.projects ?? []).map((p) => (
              <li
                key={p.name}
                className="rounded-token-lg border border-border-token bg-surface p-4 shadow-xs"
              >
                <div className="font-medium text-fg">{p.name}</div>
                <div className="mb-2 text-xs text-fg-muted">
                  Starts {formatDate(p.start_date)}
                </div>
                <Skills skills={p.skills} />
              </li>
            ))}
            {projects.isLoading && (
              <li className="text-sm text-fg-muted">Loading…</li>
            )}
          </ul>
        </section>

        <section className="rounded-token-lg border border-border-token bg-surface p-5 shadow-xs">
          {projects.data?.samples ? (
            <DemoCareersForm samples={projects.data.samples} />
          ) : sent ? (
            <div className="space-y-3" data-testid="careers-sent">
              <h2 className="text-xl font-semibold text-fg">
                Thank you, {form.name.split(' ')[0]}
              </h2>
              <p className="text-sm text-fg-muted">
                We have your CV. A thank-you email is on its way to {form.email}
                . Hannah from HR reads every CV; if your experience fits a
                project, the project lead will invite you to a short interview.
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setSent(false);
                  setForm(EMPTY);
                  setFile(null);
                }}
              >
                Send another CV
              </Button>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <h2 className="text-lg font-semibold text-fg">Send your CV</h2>
              <TextField
                label="Your name"
                name="name"
                value={form.name}
                onChange={set('name')}
                autoComplete="name"
              />
              <TextField
                label="Email"
                name="email"
                type="email"
                value={form.email}
                onChange={set('email')}
                autoComplete="email"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <TextField
                  label="Phone (optional)"
                  name="phone"
                  value={form.phone}
                  onChange={set('phone')}
                />
                <TextField
                  label="City"
                  name="city"
                  value={form.city}
                  onChange={set('city')}
                />
                <TextField
                  label="Country"
                  name="country"
                  value={form.country}
                  onChange={set('country')}
                />
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  pick(e.dataTransfer.files?.[0]);
                }}
                onClick={() => input.current?.click()}
                className={`cursor-pointer rounded-token-lg border-2 border-dashed px-4 py-6 text-center text-sm ${dragging ? 'border-brand bg-brand/5' : 'border-border-token'}`}
                data-testid="cv-drop"
              >
                {file ? (
                  <span className="font-medium text-fg">{file.name}</span>
                ) : (
                  <span className="text-fg-muted">
                    Drop your CV here or{' '}
                    <span className="font-medium text-brand">
                      choose a file
                    </span>{' '}
                    (PDF or Word, up to 5 MB)
                  </span>
                )}
                <input
                  ref={input}
                  type="file"
                  name="cv"
                  className="hidden"
                  accept=".pdf,.docx,application/pdf"
                  onChange={(e) => pick(e.target.files?.[0])}
                />
              </div>
              <label className="flex flex-col gap-1 text-sm font-medium text-fg">
                A note to us (optional)
                <textarea
                  className="rounded-token border border-border-token px-3 py-2 text-sm font-normal"
                  rows={3}
                  value={form.note}
                  onChange={set('note')}
                />
              </label>
              <label className="flex items-start gap-2 text-sm text-fg-muted">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={form.keepCv}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, keepCv: e.target.checked }))
                  }
                />
                You may keep my CV for 12 months and read it against new
                projects.
              </label>
              <p className="text-xs text-fg-muted">
                A computer reads your CV and writes a short summary for us. A
                person makes every decision; nobody is turned down by a
                computer.
              </p>
              {problem && <Alert kind="error">{problem}</Alert>}
              <Button type="submit" block disabled={sending.isLoading}>
                {sending.isLoading ? 'Sending…' : 'Send my CV'}
              </Button>
            </form>
          )}
        </section>
      </main>
      <footer className="pb-8 text-center text-xs text-fg-subtle">
        Made with <WordMark /> on Norbix · an example project: every person and
        company here is made up
      </footer>
    </div>
  );
}

/**
 * The live demo's form (DEMO_MODE): the visitor picks one of the made-up
 * sample candidates and sends that CV. No file of their own, so no real
 * person's CV reaches the shared demo; the server counts the AI steps.
 */
function DemoCareersForm({ samples }: { samples: DemoSample[] }) {
  const [send, sending] = useSendApplicationMutation();
  const [picked, setPicked] = useState(0);
  const [sent, setSent] = useState<DemoSample | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async () => {
    const body = new FormData();
    body.set('sample', String(picked));
    setProblem(null);
    try {
      await send(body).unwrap();
      setSent(samples[picked] ?? null);
    } catch (err) {
      const msg = (err as { data?: { error?: string } }).data?.error;
      setProblem(msg ?? 'The CV could not be sent. Please try again.');
    }
  };

  if (sent) {
    return (
      <div className="space-y-3" data-testid="careers-sent">
        <h2 className="text-xl font-semibold text-fg">
          {sent.name}&apos;s CV is on its way
        </h2>
        <p className="text-sm text-fg-muted">
          The workflow thanks the candidate (the email stays in the demo&apos;s
          sandbox), then an AI step reads the CV against the upcoming projects.
          Choose <strong>Look around</strong> on the sign-in page to see the
          summary under Candidates within a minute.
        </p>
        <Button variant="secondary" onClick={() => setSent(null)}>
          Send another sample CV
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="demo-careers">
      <h2 className="text-lg font-semibold text-fg">Send a sample CV</h2>
      <Alert kind="info">
        Live demo: pick one of these made-up candidates. In a real Benchwise the
        candidate fills in this form and adds their own CV.
      </Alert>
      <div className="space-y-2">
        {samples.map((s, i) => (
          <label
            key={s.file}
            className={`flex cursor-pointer items-start gap-3 rounded-token border px-3 py-2 ${picked === i ? 'border-brand bg-brand/5' : 'border-border-token'}`}
          >
            <input
              type="radio"
              name="sample"
              className="mt-1"
              checked={picked === i}
              onChange={() => setPicked(i)}
            />
            <span>
              <span className="block text-sm font-medium text-fg">
                {s.name}
              </span>
              <span className="block text-xs text-fg-muted">
                {s.headline} · {s.city}, {s.country} ·{' '}
                <a
                  href={`/demo-cvs/${s.file}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand hover:underline"
                >
                  the CV
                </a>
              </span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-xs text-fg-muted">
        A computer reads the CV and writes a short summary. A person makes every
        decision; nobody is turned down by a computer.
      </p>
      {problem && <Alert kind="error">{problem}</Alert>}
      <Button block onClick={() => void submit()} disabled={sending.isLoading}>
        {sending.isLoading ? 'Sending…' : 'Send this CV'}
      </Button>
    </div>
  );
}
