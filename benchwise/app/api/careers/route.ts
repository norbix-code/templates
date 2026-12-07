// The public careers page (no sign-in).
//
//   GET  /api/careers  the upcoming projects, as a candidate may see them
//                      (name, skills, start date; no client, no lead)
//   POST /api/careers  one application: the form fields and the CV file.
//                      Stores the CV in Norbix Files, finds or adds the
//                      candidate, adds the application. The new application
//                      starts the Norbix workflow "CV triage".
//
// In the live demo (DEMO_MODE=true) a visitor sends no file of their own:
// they pick one of the sample candidates written for the demo
// (public/demo-cvs), so no real person's CV can reach the shared demo. Every
// CV is one AI step, so the demo also counts them per visitor and for all
// visitors per day (app/lib/demoLimits.ts).
//
// Runs as the service user "Benchwise server" (see app/lib/benchwise.ts).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NextResponse } from 'next/server';
import type { Norbix } from '@norbix.ai/ts';
import { demoSettings } from '../../lib/demo';
import { careersCounter, visitorOf } from '../../lib/demoLimits';
import { notSetUpResponse } from '../../lib/portalSetup';
import {
  benchwiseIds,
  items,
  safeFileName,
  server,
  storeFile,
} from '../../lib/benchwise';
import {
  careersFormProblem,
  cvFileProblem,
} from '../../../src/features/benchwise/text';
import type {
  CareersForm,
  PublicProject,
} from '../../../src/features/benchwise/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  const s = server();
  if (!s) return notSetUpResponse();
  const res = await s.norbix.api.database.find({
    collectionName: 'projects',
    filter: JSON.stringify({ stage: { $in: ['upcoming', 'signed'] } }),
    pageSize: 20,
  });
  const projects: PublicProject[] = items<PublicProject>(res)
    .map(({ name, skills, start_date }) => ({
      name,
      skills: skills ?? [],
      start_date,
    }))
    .sort((a, b) => (a.start_date ?? 0) - (b.start_date ?? 0));
  const samples = demoSettings().on ? await demoSamples() : undefined;
  return NextResponse.json({ projects, ...(samples ? { samples } : {}) });
}

/** A sample candidate of the live demo (public/demo-cvs/samples.json). */
interface DemoSample {
  name: string;
  email: string;
  city: string;
  country: string;
  headline: string;
  file: string;
}

const DEMO_DIR = join(process.cwd(), 'public', 'demo-cvs');

async function demoSamples(): Promise<DemoSample[]> {
  return JSON.parse(
    await readFile(join(DEMO_DIR, 'samples.json'), 'utf8'),
  ) as DemoSample[];
}

/**
 * The live demo's form: the visitor picks a sample candidate by index; the
 * server takes that candidate's made-up details and CV. Answers null when
 * the request is not a valid sample, or a Response when the limit is reached.
 */
async function demoForm(
  data: FormData,
  request: Request,
): Promise<{ form: CareersForm; cv: File } | Response> {
  const samples = await demoSamples();
  // Only a sample's number: a request with a file or no sample is refused.
  const raw = data.get('sample');
  const sample =
    typeof raw === 'string' && /^\d+$/.test(raw) && !data.get('cv')
      ? samples[Number(raw)]
      : undefined;
  if (!sample) {
    return NextResponse.json(
      { error: 'In this demo, please pick one of the sample candidates.' },
      { status: 400 },
    );
  }
  const limits = demoSettings();
  if (
    !careersCounter.take(
      visitorOf(request),
      limits.aiStepsPerDay,
      limits.aiStepsTotalPerDay,
    )
  ) {
    return NextResponse.json(
      {
        error:
          'The demo has read enough CVs for today (every CV is one AI step). Please try again tomorrow.',
      },
      { status: 429 },
    );
  }
  const bytes = await readFile(join(DEMO_DIR, sample.file));
  return {
    form: {
      name: sample.name,
      email: sample.email,
      phone: '',
      city: sample.city,
      country: sample.country,
      note: 'Sent from the live demo with a sample CV.',
      keepCv: true,
    },
    cv: new File([bytes], sample.file, { type: 'application/pdf' }),
  };
}

const text = (form: FormData, key: string, max = 200) =>
  String(form.get(key) ?? '')
    .trim()
    .slice(0, max);

export async function POST(request: Request): Promise<Response> {
  const s = server();
  if (!s) return notSetUpResponse();
  const { filesIntegrationId } = benchwiseIds();
  if (!filesIntegrationId) {
    return NextResponse.json(
      { error: 'FILES_INTEGRATION_ID is not set in .env.' },
      { status: 503 },
    );
  }

  const data = await request.formData();
  if (demoSettings().on) {
    const demo = await demoForm(data, request);
    if (demo instanceof Response) return demo;
    return save(s.norbix, filesIntegrationId, demo.form, demo.cv);
  }
  const form: CareersForm = {
    name: text(data, 'name', 120),
    email: text(data, 'email', 200).toLowerCase(),
    phone: text(data, 'phone', 30),
    city: text(data, 'city', 80),
    country: text(data, 'country', 80),
    note: text(data, 'note', 2000),
    keepCv: data.get('keepCv') === 'true',
  };
  const cv = data.get('cv');
  const problem =
    careersFormProblem(form) ??
    (cv instanceof File ? cvFileProblem(cv) : 'Please add your CV.');
  if (problem || !(cv instanceof File)) {
    return NextResponse.json({ error: problem }, { status: 400 });
  }

  return save(s.norbix, filesIntegrationId, form, cv);
}

/** Stores the CV, finds or adds the candidate, adds the application. */
async function save(
  norbix: Norbix,
  filesIntegrationId: string,
  form: CareersForm,
  cv: File,
): Promise<Response> {
  try {
    const folder = `cvs/${new Date().toISOString().slice(0, 10)}`;
    const fileId = await storeFile(
      norbix,
      filesIntegrationId,
      `${folder}/${Date.now()}-${safeFileName(cv.name)}`,
      cv,
    );

    // One candidate per email address; a second CV is a second application.
    const found = await norbix.api.database.find({
      collectionName: 'candidates',
      filter: JSON.stringify({ email: form.email }),
      pageSize: 1,
    });
    let candidateId: string | undefined = items<{ _id: string }>(found)[0]?._id;
    if (!candidateId) {
      const added = await norbix.api.database.insertOne({
        collectionName: 'candidates',
        document: JSON.stringify({
          full_name: form.name,
          email: form.email,
          ...(form.phone ? { phone: form.phone } : {}),
          ...(form.city ? { city: form.city } : {}),
          ...(form.country ? { country: form.country } : {}),
          keep_cv_months: form.keepCv ? 12 : 0,
        }),
      });
      candidateId = (added as { id?: string }).id;
    }

    await norbix.api.database.insertOne({
      collectionName: 'applications',
      document: JSON.stringify({
        candidate: candidateId,
        candidate_name: form.name,
        candidate_email: form.email,
        cv: [fileId],
        cv_file_name: cv.name.slice(0, 200),
        ...(form.note ? { message: form.note } : {}),
        received_at: Math.floor(Date.now() / 1000),
        keep_cv: form.keepCv,
        status: 'received',
        hr_decision: 'open',
      }),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('careers: could not save the application', error);
    return NextResponse.json(
      {
        error:
          'Your CV could not be sent just now. Please try again in a minute.',
      },
      { status: 502 },
    );
  }
}
