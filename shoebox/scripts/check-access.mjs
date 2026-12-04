// Checks, with the SDK, that a signed-in client sees only their own invoices.
// Run: node scripts/check-access.mjs   (reads demo-logins.local and .env)
import { Norbix } from '@norbix.ai/ts';
import { required, settings as env } from './lib/settings.mjs';

const projectId = required('PROJECT_ID');

export async function signedIn(email, password) {
  const norbix = new Norbix({ projectId });
  await norbix.login({ userName: email, password });
  return norbix;
}

async function main() {
  // Signs in as two clients and Mia, and checks what each may reach, through the API.
  const marcus = await signedIn(env.CLIENT_1_EMAIL, env.CLIENT_PASSWORD);
  const tom = await signedIn(env.CLIENT_2_EMAIL, env.CLIENT_PASSWORD);
  const mia = await signedIn(env.MIA_EMAIL, env.MIA_PASSWORD);
  const files = required('FILES_INTEGRATION_ID');
  let failed = 0;
  const check = async (what, call, shouldWork) => {
    let ok = true;
    let note;
    try {
      const r = await call();
      note = JSON.stringify(r).slice(0, 80);
    } catch (e) {
      ok = false;
      note = String(e.message ?? e).slice(0, 110);
    }
    const pass = ok === shouldWork;
    if (!pass) failed += 1;
    console.warn(
      `${pass ? 'PASS' : 'FAIL'}  ${what}  (${ok ? 'allowed' : 'refused'}: ${note})`,
    );
  };
  const marcusRows =
    (
      await marcus.api.database.findOwn({
        collectionName: 'inbox_invoices',
        pageSize: 5,
      })
    ).list?.items ?? [];
  const tomRows =
    (
      await tom.api.database.findOwn({
        collectionName: 'inbox_invoices',
        pageSize: 50,
      })
    ).list?.items ?? [];
  const leak = tomRows.filter((r) => marcusRows.some((m) => m._id === r._id));
  console.warn(
    `${leak.length ? 'FAIL' : 'PASS'}  Tom's own list holds none of Marcus's invoices (${tomRows.length} rows)`,
  );
  if (leak.length) failed += 1;
  const mRow = marcusRows.find((r) => r.file?.[0]);
  if (!mRow) throw new Error('Marcus has no invoice with a file to test with');
  await check(
    'Tom reads all invoices',
    () => tom.api.database.find({ collectionName: 'inbox_invoices' }),
    false,
  );
  await check(
    "Tom reads Marcus's invoice by id",
    () =>
      tom.api.database.findOne({
        collectionName: 'inbox_invoices',
        id: mRow._id,
      }),
    false,
  );
  await check(
    "Tom changes Marcus's invoice",
    () =>
      tom.api.database.updateOne({
        collectionName: 'inbox_invoices',
        id: mRow._id,
        update: '{"status":"processed"}',
      }),
    false,
  );
  await check(
    "Tom opens Marcus's file",
    () =>
      tom.api.files.getFileById({
        filesIntegrationId: files,
        id: mRow.file[0],
      }),
    false,
  );
  await check(
    'Tom reads the client list',
    () => tom.api.database.find({ collectionName: 'office_clients' }),
    false,
  );
  await check(
    "Tom reads other clients' profiles",
    () => tom.api.database.find({ collectionName: 'client_profiles' }),
    false,
  );
  await check(
    'Tom lists the users',
    () => tom.api.membership.getUsers({}),
    false,
  );
  await check(
    'Tom invites someone',
    () => tom.api.membership.inviteUser({ email: 'nobody@example.com' }),
    false,
  );
  await check(
    'Marcus opens his own file',
    () =>
      marcus.api.files.getFileById({
        filesIntegrationId: files,
        id: mRow.file[0],
      }),
    true,
  );
  await check(
    'Mia reads every invoice',
    () => mia.api.database.find({ collectionName: 'inbox_invoices' }),
    true,
  );
  await check(
    "Mia opens Marcus's file",
    () =>
      mia.api.files.getFileById({
        filesIntegrationId: files,
        id: mRow.file[0],
      }),
    true,
  );
  await check(
    "Mia reads the clients' profiles",
    () => mia.api.database.find({ collectionName: 'client_profiles' }),
    true,
  );
  // bank statements: the same rules
  const mSt =
    (
      await marcus.api.database.findOwn({
        collectionName: 'bank_statements',
        pageSize: 5,
      })
    ).list?.items ?? [];
  const tSt =
    (
      await tom.api.database.findOwn({
        collectionName: 'bank_statements',
        pageSize: 50,
      })
    ).list?.items ?? [];
  const stLeak = tSt.filter((r) => mSt.some((m) => m._id === r._id));
  console.warn(
    `${stLeak.length ? 'FAIL' : 'PASS'}  Tom's own statements hold none of Marcus's (${tSt.length} rows)`,
  );
  if (stLeak.length) failed += 1;
  const st = mSt.find((r) => r.file?.[0]);
  if (st) {
    await check(
      'Tom reads all statements',
      () => tom.api.database.find({ collectionName: 'bank_statements' }),
      false,
    );
    await check(
      "Tom writes on Marcus's statement",
      () =>
        tom.api.database.updateOne({
          collectionName: 'bank_statements',
          id: st._id,
          update: '{"messages_count":99}',
        }),
      false,
    );
    await check(
      "Tom opens Marcus's statement file",
      () =>
        tom.api.files.getFileById({
          filesIntegrationId: files,
          id: st.file[0],
        }),
      false,
    );
    await check(
      "Mia reads Marcus's statement",
      () =>
        mia.api.database.findOne({
          collectionName: 'bank_statements',
          id: st._id,
        }),
      true,
    );
  } else console.warn('(no statement of Marcus to test with)');
  console.warn(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
}
if (process.argv[1].endsWith('check-access.mjs'))
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
