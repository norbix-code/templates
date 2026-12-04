// GET /api/lead/candidates — the signed-in project lead's own projects, the
// applications the AI matched to them, and their interviews. Nothing about
// candidates matched to other leads' projects leaves the server.
//
// GET /api/lead/candidates?cv=<application id> — a 5-minute link to open the
// CV of one of those applications.
import { NextResponse } from 'next/server';
import { notSetUpResponse } from '../../../lib/portalSetup';
import { benchwiseIds, items, server } from '../../../lib/benchwise';
import { callerFrom } from '../../../lib/leadAuth';
import type {
  Application,
  Interview,
  Project,
} from '../../../../src/features/benchwise/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SHOWN: Application['status'][] = [
  'summarised',
  'interview_proposed',
  'interview_confirmed',
];

export async function GET(request: Request): Promise<Response> {
  const s = server();
  if (!s) return notSetUpResponse();
  const caller = await callerFrom(request, s.projectId);
  if (!caller) {
    return NextResponse.json(
      { error: 'Please sign in again.' },
      { status: 401 },
    );
  }
  if (!caller.isLead) {
    return NextResponse.json(
      { error: 'This page is for project leads.' },
      { status: 403 },
    );
  }

  const { norbix } = s;
  const projects = items<Project>(
    await norbix.api.database.find({
      collectionName: 'projects',
      filter: JSON.stringify({ lead: caller.userId }),
      pageSize: 50,
    }),
  );
  const ids = projects.map((p) => p._id);
  const applications = ids.length
    ? items<Application>(
        await norbix.api.database.find({
          collectionName: 'applications',
          filter: JSON.stringify({
            best_project: { $in: ids },
            status: { $in: SHOWN },
          }),
          pageSize: 100,
        }),
      )
    : [];

  const cvFor = new URL(request.url).searchParams.get('cv');
  if (cvFor) {
    const app = applications.find((a) => a._id === cvFor);
    const fileId = app?.cv?.[0];
    const { filesIntegrationId } = benchwiseIds();
    if (!app || !fileId || !filesIntegrationId) {
      return NextResponse.json(
        { error: 'Not one of your candidates.' },
        { status: 404 },
      );
    }
    const found = await norbix.api.files.getFileById({
      filesIntegrationId,
      id: fileId,
    });
    const path = (found.file as { path?: string } | undefined)?.path;
    const signed = path
      ? await norbix.api.files.getSignedUrl({
          filesIntegrationId,
          path,
          expirationSeconds: 300,
        })
      : null;
    return NextResponse.json({
      url: (signed as { url?: string } | null)?.url ?? null,
    });
  }

  const interviews = items<Interview>(
    await norbix.api.database.find({
      collectionName: 'interviews',
      filter: JSON.stringify({ lead: caller.userId }),
      pageSize: 100,
    }),
  );
  // The lead does not need Hannah's own note or the raw error.
  const shown = applications.map(
    ({ hr_note: _n, read_error: _e, ...rest }) => rest,
  );
  return NextResponse.json({ projects, applications: shown, interviews });
}
