// npm run seed: the demo catalogue (setup/seed/catalog.json) into empty collections.
//
//   npm run seed                 products, variants, stock, bundles, promotions,
//                                the monthly box. Skips a collection that has records.
//   npm run seed -- --users      the test logins (a customer and a warehouse
//                                person). ONLY after the user agreed: an AI tool
//                                asks first. Emails and passwords come from
//                                demo-logins.local (copy demo-logins.example).
//   npm run seed -- --demo-users the hosted live demo's two shared logins
//                                (docs/demo-mode.md). ONLY after the owner
//                                agreed. Makes nothing else.
//   add --dry-run to see what would happen
//
// An admin job with the Norbix CLI (setup/lib/norbix.mjs), not the app.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import {
  DEMO_ENV_FILE,
  ROOT,
  cliFlags,
  itemsOf,
  loadIds,
  norbix,
  readEnv,
  settings,
  writeEnv,
} from './lib/norbix.mjs';

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry-run');
const catalog = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/catalog.json'), 'utf8'),
);
const posts = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/posts.json'), 'utf8'),
);
const makers = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/makers.json'), 'utf8'),
);
const ids = loadIds();
const money = (cents) => ({ value: cents / 100, currency: 'EUR' });

export const CATALOG_COLLECTIONS = [
  'products',
  'variants',
  'bundles',
  'promotions',
  'monthly_box',
  'stock',
  'posts',
  'creators',
  'builds',
];

const count = (c) => norbix('db', 'count', c).count ?? 0;

/** Every record of a collection (the catalogue is a few hundred rows). */
function findAll(collection) {
  const rows = [];
  let after;
  for (;;) {
    const page = norbix(
      'db',
      'find',
      collection,
      '--page-size',
      '100',
      ...(after ? ['--after', after] : []),
    );
    const items = itemsOf(page);
    rows.push(...items);
    if (!page.list?.hasMore) return rows;
    after = page.list.startingAfter;
  }
}

/** insert-many in chunks (it returns no ids and starts no workflows: fine here). */
function insertAll(collection, documents) {
  if (DRY) return console.log(`  would add ${documents.length} ${collection}`);
  for (let i = 0; i < documents.length; i += 50)
    norbix(
      'db',
      'insert-many',
      collection,
      '-d',
      JSON.stringify(documents.slice(i, i + 50)),
    );
  console.log(`  added ${documents.length} ${collection}`);
}

export function loadCatalog({ force = false } = {}) {
  const busy = CATALOG_COLLECTIONS.filter((c) => count(c) > 0);
  if (busy.length && !force) {
    console.log(
      `Catalogue already there (${busy.join(', ')} have records): nothing added. \`npm run reset\` starts over.`,
    );
    return;
  }
  const taxonomy = ids.taxonomies?.categories;
  if (!taxonomy)
    throw new Error('Run `npm run setup` first (no category taxonomy id).');
  const terms = Object.fromEntries(
    itemsOf(norbix('db', 'terms', taxonomy, '--page-size', '100')).map((t) => [
      t.slug,
      t.id,
    ]),
  );

  insertAll(
    'products',
    catalog.products.map((p) => ({
      title: { en: p.title, lt: p.lt.title },
      slug: p.slug,
      brand: p.brand,
      category: terms[p.category],
      kind: p.kind,
      level: p.level,
      tags: p.tags,
      summary: { en: p.summary, lt: p.lt.summary },
      description: { en: p.description, lt: p.lt.description },
      specs: { en: p.specs.join('\n'), lt: p.lt.specs.join('\n') },
      image: p.image,
      featured: p.featured,
      sort: p.sort,
    })),
  );
  const productId = DRY
    ? {}
    : Object.fromEntries(
        findAll('products').map((r) => [r.slug, r._id?.$oid ?? r._id ?? r.id]),
      );

  insertAll(
    'variants',
    catalog.products.flatMap((p) =>
      p.variants.map((v, i) => ({
        product: productId[p.slug],
        title: { en: v.title, lt: v.title_lt },
        sku: v.sku,
        price: money(v.price),
        ...(v.compareAtPrice
          ? { compare_at_price: money(v.compareAtPrice) }
          : {}),
        sort: i + 1,
      })),
    ),
  );
  const variantId = DRY
    ? {}
    : Object.fromEntries(
        findAll('variants').map((r) => [r.sku, r._id?.$oid ?? r._id ?? r.id]),
      );

  insertAll(
    'stock',
    catalog.products.flatMap((p) =>
      p.variants.map((v, i) => ({
        sku: v.sku,
        variant: variantId[v.sku],
        product_title: p.title,
        variant_title: v.title,
        available: v.stock,
        threshold: v.threshold,
        bin: `${p.category.slice(0, 3).toUpperCase()}-${String(p.sort).padStart(2, '0')}${String.fromCharCode(65 + i)}`,
        revision: 'seed',
      })),
    ),
  );
  insertAll(
    'bundles',
    catalog.bundles.map(({ lt, ...b }) => ({
      ...b,
      title: { en: b.title, lt: lt.title },
      promise: { en: b.promise, lt: lt.promise },
      description: { en: b.description, lt: lt.description },
      price: money(b.price),
      active: true,
    })),
  );
  insertAll(
    'promotions',
    catalog.promotions.map(({ title_lt, ...p }) => ({
      ...p,
      title: { en: p.title, lt: title_lt },
      ...(p.threshold ? { threshold: money(p.threshold) } : {}),
    })),
  );
  // The blog: one post a day back from today, newest first by `sort`.
  const day = 24 * 3600 * 1000;
  insertAll(
    'posts',
    posts.map((p, i) => ({
      slug: p.slug,
      pillar: p.pillar,
      themes: p.themes,
      level: p.level,
      minutes: p.minutes,
      products: p.products,
      ...(p.bundle ? { bundle: p.bundle } : {}),
      sort: p.sort,
      published: true,
      published_at: Date.now() - (posts.length - i) * day,
      title: { en: p.en.title, lt: p.lt.title },
      summary: { en: p.en.summary, lt: p.lt.summary },
      body: { en: p.en.body, lt: p.lt.body },
    })),
  );
  // Makers: creators and their builds (profiles, not sign-ins).
  insertAll(
    'creators',
    makers.creators.map((c) => ({
      name: c.name,
      slug: c.slug,
      city: c.city,
      country: c.country,
      since: c.since,
      skills: c.skills,
      sort: c.sort,
      published: true,
      tagline: { en: c.en.tagline, lt: c.lt.tagline },
      bio: { en: c.en.bio, lt: c.lt.bio },
    })),
  );
  const both = (b, key) => ({ en: b.en[key] ?? '', lt: b.lt[key] ?? '' });
  // Files a build offers: what setup uploads from setup/seed/designs/<slug>/.
  const designs = path.join(ROOT, 'setup/seed/designs');
  const kindOf = (name) =>
    name.endsWith('.stl')
      ? 'print'
      : name === 'pins.md'
        ? 'pins'
        : name === 'LICENSE.txt'
          ? 'licence'
          : 'code';
  const filesOf = (slug) =>
    existsSync(path.join(designs, slug))
      ? readdirSync(path.join(designs, slug))
          .sort()
          .map((name) => ({
            name,
            kind: kindOf(name),
            bytes: statSync(path.join(designs, slug, name)).size,
          }))
      : [];
  insertAll(
    'builds',
    makers.builds.map((b, i) => ({
      slug: b.slug,
      creator: b.creator,
      level: b.level,
      status: b.status,
      hours: b.hours,
      started: b.started,
      ...(b.finished ? { finished: b.finished } : {}),
      parts: b.parts.map((x) => ({
        sku: x.sku,
        quantity: x.qty,
        alternatives: x.alternatives ?? [],
      })),
      filaments: b.filaments ?? [],
      print_hours: b.print_hours ?? 0,
      print_grams: b.print_grams ?? 0,
      ...(b.bundle ? { bundle: b.bundle } : {}),
      posts: b.posts ?? [],
      sort: b.sort,
      published: true,
      published_at: Date.now() - (makers.builds.length - i) * day,
      title: both(b, 'title'),
      summary: both(b, 'summary'),
      story: both(b, 'story'),
      lessons: both(b, 'lessons'),
      printed: both(b, 'printed'),
      not_sold: both(b, 'not_sold'),
      files_note: both(b, 'files_note'),
      files: filesOf(b.slug),
    })),
  );
  const box = catalog.monthlyBox;
  insertAll('monthly_box', [
    {
      title: { en: box.title, lt: box.lt.title },
      summary: { en: box.summary, lt: box.lt.summary },
      bundle: box.bundle,
      price: money(box.price),
      themes: box.themes.map((t) => ({
        month: t.month,
        title: { en: t.title, lt: t.lt.title },
        summary: { en: t.summary, lt: t.lt.summary },
        parts: t.parts,
      })),
    },
  ]);
}

// ── test logins, only with --users ───────────────────────────────────────────

const PEOPLE = [
  ['CUSTOMER', 'Customer', []],
  ['WAREHOUSE', 'Shop staff', ['staff']],
];

function users() {
  const file = path.join(ROOT, 'demo-logins.local');
  if (!existsSync(file)) {
    console.error(
      'demo-logins.local is missing: copy demo-logins.example and let the user choose the passwords.',
    );
    process.exit(2);
  }
  const lines = readFileSync(file, 'utf8').split('\n');
  const existing = itemsOf(norbix('users', 'list', '--page-size', '200'));
  for (const [key, label, roles] of PEOPLE) {
    const email = settings[`${key}_EMAIL`];
    const password = settings[`${key}_PASSWORD`];
    const first = settings[`${key}_FIRST_NAME`] ?? '';
    const last = settings[`${key}_LAST_NAME`] ?? '';
    if (!email || !password) {
      console.log(
        `  skip ${label}: ${key}_EMAIL / ${key}_PASSWORD not in demo-logins.local`,
      );
      continue;
    }
    let user = existing.find((u) => (u.email ?? u.primaryEmail) === email);
    if (user) console.log(`  same: ${label} ${email}`);
    else if (DRY) console.log(`  would add ${label} ${email}`);
    else {
      // The password goes in through the environment, not the command line.
      const run = spawnSync(
        'norbix',
        [
          'users',
          'register',
          '--email',
          email,
          '--first-name',
          first,
          '--last-name',
          last,
          ...cliFlags(),
          '--json',
        ],
        {
          encoding: 'utf8',
          env: { ...process.env, NORBIX_USER_PASSWORD: password },
        },
      );
      const answer = run.stdout;
      user = { id: answer.match(/usr_[A-Za-z0-9]+/)?.[0] };
      console.log(`  added ${label} ${email}`);
    }
    const roleIds = roles.map((r) => ids.roles?.[r]).filter(Boolean);
    if (user?.id && roleIds.length && !DRY)
      norbix(
        'users',
        'set-roles',
        user.id,
        ...roleIds.flatMap((r) => ['--role', r]),
        '--role',
        'Authenticated',
        '--yes',
      );
    if (user?.id) {
      const i = lines.findIndex((l) => l.startsWith(`${key}_USER_ID=`));
      if (i >= 0) lines[i] = `${key}_USER_ID=${user.id}`;
      else lines.push(`${key}_USER_ID=${user.id}`);
    }
  }
  if (!DRY) writeFileSync(file, lines.join('\n'));
}

// ── the live demo's two shared logins, only with --demo-users ───────────────
// "Look around" (demo-viewer) and "Try as manager" (demo-manager). Their
// emails are random, so nobody can lock them with wrong passwords, and they
// get no default role. Emails and passwords go to demo-deploy.env.local and
// are never printed. Run `npm run setup -- --only demo` first (the roles).
function demoUsers() {
  const saved = readEnv(DEMO_ENV_FILE);
  const existing = new Set(
    DRY
      ? []
      : itemsOf(norbix('users', 'list', '--page-size', '200')).map((u) =>
          String(u.email ?? u.primaryEmail ?? '').toLowerCase(),
        ),
  );
  for (const [key, role, first] of [
    ['DEMO_VIEWER', 'demo-viewer', 'Visitor'],
    ['DEMO_MANAGER', 'demo-manager', 'Manager'],
  ]) {
    const email = saved[`${key}_EMAIL`];
    if (
      email &&
      saved[`${key}_PASSWORD`] &&
      existing.has(email.toLowerCase())
    ) {
      console.log(`  same: the ${role} login`);
      continue;
    }
    if (DRY) {
      console.log(
        `  would add the ${role} login (random example.com email, no default role) → ${DEMO_ENV_FILE}`,
      );
      continue;
    }
    const newEmail = `${role}-${randomBytes(6).toString('hex')}@example.com`;
    const password = randomBytes(18).toString('base64url');
    // The password goes in through the environment, not the command line.
    const run = spawnSync(
      'norbix',
      [
        'users',
        'register',
        '--email',
        newEmail,
        '--first-name',
        first,
        '--last-name',
        'Demo',
        '--name',
        `${first} (demo)`,
        '--with-permissions',
        '--skip-default-role',
        '--role',
        role,
        ...cliFlags(),
        '--json',
      ],
      {
        encoding: 'utf8',
        env: { ...process.env, NORBIX_USER_PASSWORD: password },
      },
    );
    if (run.status !== 0 || !/usr_[A-Za-z0-9]+/.test(run.stdout))
      throw new Error(`The ${role} login was not made: ${run.stderr.trim()}`);
    writeEnv(
      { [`${key}_EMAIL`]: newEmail, [`${key}_PASSWORD`]: password },
      DEMO_ENV_FILE,
    );
    console.log(`  added the ${role} login → ${DEMO_ENV_FILE} (not shown)`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(`Seeding ${settings.PROJECT_ID}${DRY ? ' (dry run)' : ''}`);
  if (argv.includes('--demo-users')) {
    demoUsers();
    process.exit(0);
  }
  loadCatalog();
  if (argv.includes('--users')) users();
}
