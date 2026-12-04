// Brings the demo back to a clean, believable state for a recording:
// empties the board (cars, part groups, cards, offers), deletes the card
// photos from the storage, and writes Ray's plan again through the Norbix AI
// tools (setup/seed.mjs). Logins and roles stay.
//
//   npm run reset                         clean board, no AI search (costs no model call)
//   npm run reset -- --search "front grille"
//                                         then starts the AI search on that card
//                                         (the workflow "Find part offers": one
//                                         web search and one model call per card)
//   npm run reset -- --halfway            the same board some weeks later: the
//                                         first jobs of every column done
//   npm run reset -- --dry-run            only says what it would delete
//
// It uses the norbix CLI (settings in .env.local), not the app:
// nobody in the app may delete a board.
import { norbix, setting } from './lib/norbix-cli.mjs';
import { writePlan } from './seed.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const halfway = args.includes('--halfway');
const searchAt = args.indexOf('--search');
const searches =
  searchAt >= 0
    ? (args[searchAt + 1] ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];

const COLLECTIONS = ['offers', 'cards', 'part_groups', 'cars'];

function filesIntegration() {
  return setting('FILES_INTEGRATION_ID');
}

/** Every stored file under a folder, folder by folder. */
async function filesUnder(folder) {
  const page = await norbix(
    'files',
    'list',
    folder,
    '-i',
    filesIntegration(),
    '--all',
  );
  const here = (page.list?.items ?? []).map(
    (f) => f.path ?? `${folder}/${f.name}`,
  );
  const deeper = await Promise.all(
    (page.folders ?? []).map((f) => filesUnder(f.replace(/\/$/, ''))),
  );
  return [...here, ...deeper.flat()];
}

async function main() {
  for (const c of COLLECTIONS) {
    const { count } = await norbix('db', 'count', c);
    console.warn(`${dryRun ? 'Would delete' : 'Deleting'} ${count ?? 0} ${c}`);
    if (!dryRun && count) await norbix('db', 'delete', c, '--all', '--yes');
  }

  const photos = filesIntegration() ? await filesUnder('cards') : [];
  console.warn(
    `${dryRun ? 'Would delete' : 'Deleting'} ${photos.length} card photos`,
  );
  if (!dryRun) {
    for (const path of photos) {
      await norbix('files', 'delete', path, '-i', filesIntegration(), '--yes');
    }
  }
  if (dryRun) return;

  await writePlan();

  if (halfway) {
    // the mechanics' first jobs of every column (positions 0 to 5) are done
    await norbix(
      'db',
      'update',
      'cards',
      '--many',
      '--filter',
      JSON.stringify({ assignee_kind: 'person', position: { $lte: 5 } }),
      '--update',
      JSON.stringify({ status: 'done' }),
      '--yes',
    );
    console.warn('Halfway: the first jobs of every column are done.');
  }

  for (const part of searches) {
    const found = await norbix(
      'db',
      'find',
      'cards',
      '--filter',
      JSON.stringify({ assignee_kind: 'ai', part_name: part }),
    );
    const card = found.list?.items?.[0];
    if (!card) {
      console.warn(`No AI card for "${part}"`);
      continue;
    }
    await norbix(
      'db',
      'update',
      'cards',
      '--id',
      card._id,
      '--update',
      JSON.stringify({ status: 'searching' }),
      '--yes',
    );
    console.warn(
      `Started the AI search for "${part}" (workflow Find part offers).`,
    );
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
