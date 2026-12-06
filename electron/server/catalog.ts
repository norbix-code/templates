// The catalogue, read from Norbix: categories (taxonomy "Product categories"),
// products, variants, bundles, promotions, the monthly box, and the stock on
// the shelf. Kept for 20 seconds so a page view is not ten API calls.

import type {
  Build,
  BuildFile,
  BuildSummary,
  Bundle,
  Catalog,
  Creator,
  Level,
  Pillar,
  Post,
  PostSummary,
  Product,
  Promotion,
  Variant,
} from '../src/domain/types.ts';
import { settings } from './config.ts';
import { previewPhotos } from './preview.ts';
import { fromMoney, recordId, refId, serviceClient } from './norbix.ts';
import { findAll, type Row } from './records.ts';

const CACHE_MS = 20_000;
// One cache per language (Norbix answers translatable fields in the asked one).
const cached = new Map<string, { at: number; catalog: Catalog }>();
const loading = new Map<string, Promise<Catalog>>();

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
/** A {lt, en} value (not a Norbix translatable field) in the asked language. */
const pick = (v: unknown, lang: string) =>
  typeof v === 'string'
    ? v
    : str(
        (v as Record<string, unknown> | undefined)?.[lang] ??
          (v as Record<string, unknown> | undefined)?.en,
      );
const num = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? v : 0;

async function load(lang: string): Promise<Catalog> {
  const client = serviceClient(lang);
  const [
    terms,
    products,
    variants,
    bundles,
    promotions,
    boxes,
    stock,
    posts,
    creators,
    builds,
  ] = await Promise.all([
    findTerms(client),
    findAll(client, 'products'),
    findAll(client, 'variants'),
    findAll(client, 'bundles', { active: true }),
    findAll(client, 'promotions', { active: true }),
    findAll(client, 'monthly_box'),
    findAll(client, 'stock'),
    findAll(client, 'posts', { published: true }),
    findAll(client, 'creators', { published: true }),
    findAll(client, 'builds', { published: true }),
  ]);

  // A category switched off in Norbix (its term's "On sale") hides its products.
  const onSale = terms.filter(
    (t) => (t.meta as Row | undefined)?.active !== false,
  );
  const saleSlugs = new Set(onSale.map((t) => str(t.slug)));
  const preview = previewPhotos();
  const termSlug = new Map(terms.map((t) => [str(t.id), str(t.slug)]));
  const available = new Map(stock.map((s) => [str(s.sku), num(s.available)]));

  const variantsOf = new Map<string, Variant[]>();
  for (const v of [...variants].sort((a, b) => num(a.sort) - num(b.sort))) {
    const list = variantsOf.get(refId(v.product)) ?? [];
    list.push({
      id: recordId(v),
      sku: str(v.sku),
      title: str(v.title),
      price: fromMoney(v.price),
      compareAtPrice: v.compare_at_price ? fromMoney(v.compare_at_price) : null,
      available: available.get(str(v.sku)) ?? 0,
    });
    variantsOf.set(refId(v.product), list);
  }

  const shelf: Product[] = products
    .sort((a, b) => num(a.sort) - num(b.sort))
    .map((p) => ({
      id: recordId(p),
      slug: str(p.slug),
      title: str(p.title),
      brand: str(p.brand),
      category: termSlug.get(refId(p.category)) ?? '',
      kind: str(p.kind),
      level: (str(p.level) || 'beginner') as Level,
      tags: strings(p.tags),
      summary: str(p.summary),
      description: str(p.description),
      specs: str(p.specs)
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      image: str(p.image) || `/products/${str(p.slug)}.svg`,
      ...(str(p.photo_url).startsWith('https://')
        ? {
            photo: {
              url: str(p.photo_url),
              author: str(p.photo_author),
              licence: str(p.photo_licence),
              licenceUrl: str(p.photo_licence_url),
              source: str(p.photo_source),
            },
          }
        : preview.has(str(p.slug))
          ? { photo: preview.get(str(p.slug)) }
          : {}),
      featured: p.featured === true,
      variants: variantsOf.get(recordId(p)) ?? [],
    }))
    .filter((p) => p.variants.length && saleSlugs.has(p.category));
  const onShelf = new Set(shelf.flatMap((p) => p.variants.map((v) => v.sku)));

  const box = boxes[0];
  return {
    lang: lang === 'en' ? 'en' : 'lt',
    posts: posts.sort((a, b) => num(a.sort) - num(b.sort)).map(postSummary),
    creators: creators.sort((a, b) => num(a.sort) - num(b.sort)).map(creatorOf),
    builds: builds.sort((a, b) => num(a.sort) - num(b.sort)).map(buildSummary),
    categories: onSale.map((t) => ({
      slug: str(t.slug),
      title: str(t.name),
      blurb: str(t.description),
    })),
    products: shelf,
    bundles: bundles
      .sort((a, b) => num(a.sort) - num(b.sort))
      .map((b): Bundle => ({
        id: recordId(b),
        slug: str(b.slug),
        title: str(b.title),
        promise: str(b.promise),
        description: str(b.description),
        level: (str(b.level) || 'beginner') as Level,
        image: str(b.image) || `/bundles/${str(b.slug)}.svg`,
        price: fromMoney(b.price),
        items: (Array.isArray(b.items) ? b.items : []).map((i: Row) => ({
          sku: str(i.sku),
          quantity: num(i.quantity) || 1,
        })),
      }))
      // A bundle with a part from a category that is off is not sold either.
      .filter((b) => b.items.every((i) => onShelf.has(i.sku))),
    promotions: promotions.map((p): Promotion => ({
      title: str(p.title),
      kind: str(p.kind) as Promotion['kind'],
      code: str(p.code).toUpperCase() || undefined,
      percent: num(p.percent) || undefined,
      minDistinct: num(p.min_distinct) || undefined,
      categories: strings(p.categories),
      threshold: p.threshold ? fromMoney(p.threshold) : undefined,
      giftSku: str(p.gift_sku) || undefined,
    })),
    monthlyBox: box
      ? {
          title: str(box.title),
          price: fromMoney(box.price),
          summary: str(box.summary),
          themes: (Array.isArray(box.themes) ? box.themes : []).map(
            (t: Row) => ({
              month: String(t.month ?? ''),
              title: pick(t.title, lang),
              summary: pick(t.summary, lang),
            }),
          ),
        }
      : null,
  };
}

function postSummary(p: Row): PostSummary {
  return {
    slug: str(p.slug),
    title: str(p.title),
    summary: str(p.summary),
    pillar: (str(p.pillar) || 'build') as Pillar,
    themes: strings(p.themes),
    level: (str(p.level) || 'beginner') as Level,
    minutes: num(p.minutes),
    products: strings(p.products),
    bundle: str(p.bundle) || undefined,
    publishedAt: num(p.published_at),
  };
}

function creatorOf(c: Row): Creator {
  return {
    slug: str(c.slug),
    name: str(c.name),
    tagline: str(c.tagline),
    bio: str(c.bio),
    city: str(c.city),
    country: str(c.country),
    since: num(c.since),
    skills: strings(c.skills).filter((s): s is Pillar =>
      ['solder', 'print', 'build'].includes(s),
    ),
  };
}

function buildSummary(b: Row): BuildSummary {
  return {
    slug: str(b.slug),
    creator: str(b.creator),
    title: str(b.title),
    summary: str(b.summary),
    level: (str(b.level) || 'beginner') as Level,
    status: str(b.status) === 'building' ? 'building' : 'finished',
    hours: num(b.hours),
    started: str(b.started),
    finished: str(b.finished) || undefined,
    parts: (Array.isArray(b.parts) ? (b.parts as Row[]) : [])
      .map((x) => ({
        sku: str(x.sku),
        quantity: Math.max(1, num(x.quantity)),
        alternatives: strings(x.alternatives),
      }))
      .filter((x) => x.sku),
    filaments: strings(b.filaments),
    printHours: num(b.print_hours),
    printGrams: num(b.print_grams),
    bundle: str(b.bundle) || undefined,
    posts: strings(b.posts),
    publishedAt: num(b.published_at),
  };
}

const KINDS = ['print', 'code', 'pins', 'licence'] as const;

function filesOf(v: unknown): BuildFile[] {
  return (Array.isArray(v) ? (v as Row[]) : []).flatMap((f) => {
    const name = str(f.name);
    const kind = KINDS.find((k) => k === f.kind);
    return /^[a-z0-9][a-z0-9.-]{0,79}$/i.test(name) && kind
      ? [{ name, kind, bytes: num(f.bytes) }]
      : [];
  });
}

/** One build with its log, in `lang` (null when there is none). */
export async function getBuild(
  slug: string,
  lang = 'lt',
): Promise<Build | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const rows = await findAll(serviceClient(lang), 'builds', {
    slug,
    published: true,
  });
  const b = rows[0];
  return b
    ? {
        ...buildSummary(b),
        story: str(b.story),
        lessons: str(b.lessons),
        printed: str(b.printed),
        notSold: str(b.not_sold),
        filesNote: str(b.files_note),
        files: settings.filesIntegrationId ? filesOf(b.files) : [],
      }
    : null;
}

/** One blog post with its body, in `lang` (null when there is none). */
export async function getPost(slug: string, lang = 'lt'): Promise<Post | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const rows = await findAll(serviceClient(lang), 'posts', {
    slug,
    published: true,
  });
  const p = rows[0];
  return p ? { ...postSummary(p), body: str(p.body) } : null;
}

async function findTerms(
  client: ReturnType<typeof serviceClient>,
): Promise<Row[]> {
  const answer = await client.api.database.findTerms({
    taxonomyName: 'product-categories',
    pagingArgs: { pageSize: 100 },
  });
  return ((answer.list as { items?: Row[] } | undefined)?.items ?? []) as Row[];
}

/** The catalogue as the shop sells it now, in `lang`. `fresh` skips the cache (checkout). */
export async function getCatalog(fresh = false, lang = 'lt'): Promise<Catalog> {
  const hit = cached.get(lang);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.catalog;
  let job = loading.get(lang);
  if (!job) {
    job = load(lang).finally(() => loading.delete(lang));
    loading.set(lang, job);
  }
  const catalog = await job;
  cached.set(lang, { at: Date.now(), catalog });
  return catalog;
}

/** After a stock change: the next page view reads the shelf again. */
export function forgetCatalog() {
  cached.clear();
}

/**
 * One of a build's files, read from Norbix Files. Only a name the build's own
 * record lists can be read: the storage path is never taken from the address.
 */
export async function getBuildFile(
  slug: string,
  name: string,
): Promise<{ file: BuildFile; bytes: Uint8Array } | null> {
  const build = await getBuild(slug, 'en');
  const file = build?.files.find((f) => f.name === name);
  if (!build || !file) return null;
  const bytes = await serviceClient('en').api.files.downloadFileApi({
    filesIntegrationId: settings.filesIntegrationId,
    path: `designs/${build.slug}/${file.name}`,
  });
  return { file, bytes };
}
