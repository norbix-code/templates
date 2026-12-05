// npm run prices: sets every variant's price from the market.
//
//   npm run prices                       read the market, set prices (prints a table of changes)
//   npm run prices -- --dry-run          show what would change, change nothing
//   npm run prices -- --import a.json b.json …   add research (a SKU researched
//                                              again replaces its old rows)
//                                        load competitor / supplier research (JSON from a
//                                        person or an AI tool) into setup/seed/market-prices.json
//                                        and, when PRICE_TRACKER_PROJECT_ID is set, into the
//                                        Price Tracker project
//
// Where the market comes from:
//   - PRICE_TRACKER_PROJECT_ID set: the Price Tracker project (another Norbix project):
//     "Sell" watch items (one per variant) hold the Lithuanian shops that sell the same
//     product, "Buy" watch items hold the supplier listings (AliExpress, Temu…). Each
//     source keeps its last price; price snapshots keep the history.
//   - otherwise: setup/seed/market-prices.json (the last research, committed).
//
// The rule (setup/norbix/pricing.json): aim a little below the cheapest Lithuanian
// shop selling the same original product, but never below the landed cost plus the
// minimum margin. A clone listing never sets the cost of an original board.
// What changed is written on each variant (price, cost, competitor, note).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  DEFINITION,
  ROOT,
  itemsOf,
  norbix,
  norbixWith,
  settings,
} from './lib/norbix.mjs';

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry-run');
const RULES = JSON.parse(
  readFileSync(path.join(DEFINITION, 'pricing.json'), 'utf8'),
);
const MARKET_FILE = path.join(ROOT, 'setup/seed/market-prices.json');
const CATALOG = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/catalog.json'), 'utf8'),
);
const money = (cents) => ({ value: Math.round(cents) / 100, currency: 'EUR' });
const cents = (eur) => Math.round(Number(eur) * 100);

const tracker = settings.PRICE_TRACKER_PROJECT_ID
  ? [
      ...(settings.PRICE_TRACKER_PROFILE
        ? ['--profile', settings.PRICE_TRACKER_PROFILE]
        : []),
      '--project',
      settings.PRICE_TRACKER_PROJECT_ID,
      ...(settings.PRICE_TRACKER_REGION
        ? ['--region', settings.PRICE_TRACKER_REGION]
        : []),
    ]
  : null;
const pt = (...args) => norbixWith(tracker, ...args);

// ── the catalogue's variants ────────────────────────────────────────────────

const VARIANTS = CATALOG.products.flatMap((p) =>
  p.variants.map((v) => ({
    sku: v.sku,
    product: p,
    variant: v,
    base: v.price,
  })),
);
const bySku = Object.fromEntries(VARIANTS.map((x) => [x.sku, x]));
const isGeneric = (p) => RULES.genericBrands.includes(p.brand);

// ── rounding ────────────────────────────────────────────────────────────────

/** Down to the nearest x.90 (the competitor target). */
const roundDown = (c) => Math.max(90, Math.floor((c - 90) / 100) * 100 + 90);
/** Up to the nearest x.90 (the margin floor). */
const roundUp = (c) => Math.ceil((c - 90) / 100) * 100 + 90;

// ── import research into the market file (and the Price Tracker) ────────────

function importResearch(files) {
  const competitors = [];
  const suppliers = [];
  for (const f of files) {
    const data = JSON.parse(readFileSync(f, 'utf8'));
    for (const o of data.offers ?? []) {
      if (!bySku[o.sku] || !(Number(o.price_eur) > 0)) continue;
      if (o.marketplace) suppliers.push({ ...o, checkedAt: data.checkedAt });
      else competitors.push({ ...o, checkedAt: data.checkedAt });
    }
  }
  // The research adds to the market file: a SKU researched again loses its
  // old rows, every other SKU keeps them. Only the new rows go to the tracker.
  const researched = new Set([...competitors, ...suppliers].map((o) => o.sku));
  const before = existsSync(MARKET_FILE)
    ? JSON.parse(readFileSync(MARKET_FILE, 'utf8'))
    : { competitors: [], suppliers: [] };
  const keep = (rows) => rows.filter((o) => !researched.has(o.sku));
  const market = {
    checkedAt: new Date().toISOString().slice(0, 10),
    competitors: [...keep(before.competitors), ...competitors],
    suppliers: [...keep(before.suppliers), ...suppliers],
  };
  if (!DRY) writeFileSync(MARKET_FILE, JSON.stringify(market, null, 1) + '\n');
  console.log(
    `Market file: ${competitors.length} competitor offers and ${suppliers.length} supplier listings for ${researched.size} SKUs added; ${market.competitors.length} + ${market.suppliers.length} in all ${DRY ? '(dry run, not written)' : `→ ${MARKET_FILE}`}`,
  );
  if (tracker) pushToTracker({ competitors, suppliers });
}

/** The term ids of the Price Tracker's pick lists, by taxonomy and term name. */
function trackerTerms() {
  const terms = {};
  for (const tx of itemsOf(pt('db', 'taxonomies', '--page-size', '50'))) {
    const name = tx.name ?? tx.taxonomyName;
    terms[name] = Object.fromEntries(
      itemsOf(pt('db', 'terms', tx.id ?? tx.viewId, '--page-size', '100')).map(
        (t) => [t.name, t.id],
      ),
    );
  }
  return terms;
}

function findAll(run, collection, filter) {
  const rows = [];
  let after;
  for (;;) {
    const page = run(
      'db',
      'find',
      collection,
      '--filter',
      JSON.stringify(filter),
      '--page-size',
      '100',
      ...(after ? ['--after', after] : []),
    );
    rows.push(...itemsOf(page));
    if (!page.list?.hasMore) return rows;
    after = page.list.startingAfter;
  }
}
const idOf = (r) => r._id?.$oid ?? r._id ?? r.id;

function pushToTracker(market) {
  const T = trackerTerms();
  const term = (tx, name) => T[tx]?.[name];
  const avail = (a) =>
    /out|nėra|sold/i.test(a ?? '')
      ? term('Availability', 'Out of stock')
      : /stock|yra|sandėl/i.test(a ?? '')
        ? term('Availability', 'In stock')
        : term('Availability', 'Unknown');
  const now = Date.now();
  // One "Sell" and one "Buy" watch item per variant that has offers. Found again by title.
  const existing = findAll(pt, 'watch_items', {
    title: { $regex: '^Electron' },
  });
  const itemFor = (kind, x) => {
    const title = `Electron ${kind === 'Sell' ? 'sell' : 'buy'} · ${x.product.title} · ${x.variant.title} (${x.sku})`;
    let row = existing.find((r) => r.title === title);
    if (!row) {
      if (DRY) return (console.log(`  would add watch item "${title}"`), null);
      pt(
        'db',
        'insert',
        'watch_items',
        '-d',
        JSON.stringify({
          title,
          deal_type: term('Deal type', kind),
          category: term('Item category', 'Electronics'),
          countries: [term('Country', kind === 'Sell' ? 'Lithuania' : 'EU')],
          details: `sku:${x.sku} · Electron template (templates/electron). ${kind === 'Sell' ? 'Lithuanian shops selling the same product.' : 'Where Electron could buy it (supplier listings).'}`,
          my_price: money(x.base),
          is_active: true,
          recheck_requested: false,
        }),
      );
      row = findAll(pt, 'watch_items', { title })[0];
      existing.push(row);
    }
    return row;
  };
  const sources = findAll(pt, 'sources', {});
  const addSource = (item, o, site, title, priceEur, note) => {
    if (!item || !o.url) return;
    if (
      sources.some(
        (s) =>
          s.url === o.url &&
          (s.item === idOf(item) || s.item?.id === idOf(item)),
      )
    )
      return;
    if (DRY) return;
    pt(
      'db',
      'insert',
      'sources',
      '-d',
      JSON.stringify({
        item: idOf(item),
        url: o.url,
        title: String(title ?? '').slice(0, 200),
        site,
        kind: term('Source kind', 'Single'),
        status: term('Source status', 'Qualified'),
        decided_by: term('Decided by', 'Model'),
        reason: note,
        read_method: 'page_text',
        last_price: money(cents(priceEur)),
        availability: avail(o.availability),
        last_checked_at: now,
        next_check_at: now + 7 * 86400000,
        fail_count: 0,
      }),
    );
    const source = findAll(pt, 'sources', { url: o.url, item: idOf(item) })[0];
    pt(
      'db',
      'insert',
      'price_snapshots',
      '-d',
      JSON.stringify({
        item: idOf(item),
        source: idOf(source),
        price: money(cents(priceEur)),
        availability: avail(o.availability),
        checked_at: now,
        listing_title: String(title ?? '').slice(0, 200),
        note,
      }),
    );
    sources.push(source);
  };
  let n = 0;
  for (const o of market.competitors) {
    const x = bySku[o.sku];
    addSource(
      itemFor('Sell', x),
      o,
      o.site,
      o.title_on_site,
      o.price_eur,
      `${o.clone ? 'clone/compatible' : 'same product'}${o.pack_qty ? `, pack ${o.pack_qty}` : ''}${o.note ? `; ${o.note}` : ''}`,
    );
    n++;
  }
  for (const o of market.suppliers) {
    const x = bySku[o.sku];
    addSource(
      itemFor('Buy', x),
      o,
      o.marketplace,
      o.title,
      Number(o.price_eur) + Number(o.shipping_eur ?? 0),
      `${o.original ? 'original' : 'clone/compatible'}, pack ${o.pack_qty ?? 1}, incl. shipping ${o.shipping_eur ?? '?'} €; ${o.price_source ?? ''}${o.note ? `; ${o.note}` : ''}`,
    );
    n++;
  }
  console.log(
    `Price Tracker: ${n} sources ${DRY ? 'would be' : ''} recorded with their price snapshots.`,
  );
}

// ── read the market ─────────────────────────────────────────────────────────

function readMarket() {
  if (!tracker) return JSON.parse(readFileSync(MARKET_FILE, 'utf8'));
  // From the Price Tracker: every source of the "Electron …" watch items, at its last price.
  const items = findAll(pt, 'watch_items', { title: { $regex: '^Electron' } });
  const skuOf = Object.fromEntries(
    items.map((i) => [
      idOf(i),
      String(i.details ?? '').match(/sku:([A-Z0-9-]+)/)?.[1],
    ]),
  );
  const kindOf = Object.fromEntries(
    items.map((i) => [
      idOf(i),
      String(i.title).startsWith('Electron sell') ? 'sell' : 'buy',
    ]),
  );
  // Availability is a pick list there: its term ids back to names.
  const T = trackerTerms();
  const availabilityName = Object.fromEntries(
    Object.entries(T.Availability ?? {}).map(([name, id]) => [id, name]),
  );
  const competitors = [];
  const suppliers = [];
  for (const s of findAll(pt, 'sources', {})) {
    const item = typeof s.item === 'string' ? s.item : s.item?.id;
    const sku = skuOf[item];
    if (!sku || !s.last_price?.value) continue;
    const reason = String(s.reason ?? '');
    const availabilityId =
      typeof s.availability === 'string' ? s.availability : s.availability?.id;
    const row = {
      sku,
      url: s.url,
      site: s.site,
      price_eur: s.last_price.value,
      availability: availabilityName[availabilityId] ?? '',
      note: reason,
    };
    const packInReason = reason.match(/pack (\d+)/)?.[1];
    if (kindOf[item] === 'sell')
      competitors.push({
        ...row,
        clone: /clone/.test(reason),
        ...(packInReason ? { pack_qty: Number(packInReason) } : {}),
      });
    else
      suppliers.push({
        ...row,
        shipping_eur: 0,
        original: /^original/.test(reason),
        pack_qty: Number(reason.match(/pack (\d+)/)?.[1] ?? 1),
      });
  }
  return {
    checkedAt: new Date().toISOString().slice(0, 10),
    competitors,
    suppliers,
  };
}

// ── decide the prices ───────────────────────────────────────────────────────

/** How many of the item a variant holds: "5-pack" → 5, "Pair" → 2, anything else → 1. */
export const packOf = (title = '') => {
  const m = String(title).match(/(\d+)\s*-?\s*pack/i);
  return m ? Number(m[1]) : /^pair$/i.test(String(title).trim()) ? 2 : 1;
};
const NOT_SAME =
  /approximate|closest|substitute|not the same|different pack|no .{0,60} found/i;

export function decide(x, market, rules = RULES) {
  const generic = isGeneric(x.product);
  const pack = packOf(x.variant?.title);
  // Only the same product counts: not a clone of a branded board, not a near
  // match (another pack size, another kit), not out of stock.
  const rivals = market.competitors.filter(
    (o) =>
      o.sku === x.sku &&
      (generic || !o.clone) &&
      !NOT_SAME.test(o.note ?? '') &&
      (o.pack_qty === null ||
        o.pack_qty === undefined ||
        Number(o.pack_qty) === pack) &&
      !/out of stock|sold out|nėra|neturime|išparduota/i.test(
        o.availability ?? '',
      ),
  );
  // A supplier listing of n pieces gives a cost per piece; a "pack" of more
  // than 20 is a set (e.g. 600 resistors), not 600 separate items.
  const supply = market.suppliers.filter(
    (o) => o.sku === x.sku && (!rules.originalsOnly || generic || o.original),
  );
  const piecesIn = (o) =>
    Number(o.pack_qty ?? 1) > 20 ? 1 : Math.max(1, Number(o.pack_qty ?? 1));
  const unitCost = (o) =>
    ((Number(o.price_eur) + Number(o.shipping_eur ?? 0)) / piecesIn(o)) *
      pack *
      (1 + rules.importDuty) +
    rules.handlingPerUnit;
  const cheapest = rivals.sort((a, b) => a.price_eur - b.price_eur)[0];
  const best = supply.sort((a, b) => unitCost(a) - unitCost(b))[0];
  const cost = best ? cents(unitCost(best)) : null;
  const floor = cost ? roundUp(cost / (1 - rules.minMargin)) : null;
  let price;
  let note;
  if (cheapest) {
    const target = roundDown(cents(cheapest.price_eur) * (1 - rules.undercut));
    // One far dearer listing (a marketplace reseller) must not drag the price up.
    const cap = roundUp(x.base * (1 + rules.maxRaise));
    const capped = Math.min(target, cap);
    price = floor ? Math.max(capped, floor) : capped;
    note =
      floor && floor > capped
        ? `margin floor ${(rules.minMargin * 100).toFixed(0)}% over cost: above ${cheapest.site} (${cheapest.price_eur} €)`
        : capped < target
          ? `raise capped at ${(rules.maxRaise * 100).toFixed(0)}%: cheapest LT offer ${cheapest.site} (${cheapest.price_eur} €) is far above our price`
          : `${(rules.undercut * 100).toFixed(0)}% below ${cheapest.site} (${cheapest.price_eur} €)`;
    if (!cost) note += '; cost unknown (no original supplier listing)';
  } else if (floor) {
    price = Math.min(
      Math.max(x.base, floor),
      roundUp(x.base * (1 + rules.maxRaise)),
    );
    note =
      'no Lithuanian competitor found: catalogue price, kept above the margin floor';
  } else {
    price = x.base;
    note = 'no market data: catalogue price';
  }
  return { price, cost, competitor: cheapest, supplier: best, note };
}

function applyPrices() {
  const market = readMarket();
  const live = Object.fromEntries(
    findAll(norbix, 'variants', {}).map((r) => [r.sku, r]),
  );
  const rows = [];
  for (const x of VARIANTS) {
    const d = decide(x, market);
    const row = live[x.sku];
    if (!row) continue;
    const before = Math.round(Number(row.price?.value ?? 0) * 100);
    rows.push([
      x.sku,
      before,
      d.price,
      d.cost,
      d.competitor?.price_eur,
      d.note,
    ]);
    if (DRY) continue;
    norbix(
      'db',
      'update',
      'variants',
      '--id',
      idOf(row),
      '-u',
      JSON.stringify({
        price: money(d.price),
        ...(d.cost
          ? {
              cost: money(d.cost),
              cost_source: String(d.supplier?.url ?? '').slice(0, 300),
            }
          : {}),
        ...(d.competitor
          ? {
              competitor_price: money(cents(d.competitor.price_eur)),
              competitor_site: d.competitor.site,
              competitor_url: String(d.competitor.url).slice(0, 300),
            }
          : {}),
        price_checked_at: Date.now(),
        pricing_note: d.note.slice(0, 300),
      }),
    );
  }
  const eur = (c) =>
    c === null || c === undefined ? '–' : (c / 100).toFixed(2);
  console.log(
    'SKU'.padEnd(24),
    'was'.padStart(8),
    'now'.padStart(8),
    'cost'.padStart(8),
    'rival'.padStart(8),
    ' how',
  );
  for (const [sku, a, b, c, r, n] of rows)
    console.log(
      sku.padEnd(24),
      eur(a).padStart(8),
      eur(b).padStart(8),
      eur(c).padStart(8),
      String(r ?? '–').padStart(8),
      '',
      n,
    );
  const changed = rows.filter(([, a, b]) => a !== b).length;
  console.log(
    `\n${changed} of ${rows.length} prices ${DRY ? 'would change' : 'changed'} (market of ${market.checkedAt}).`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = argv.indexOf('--import');
  if (i >= 0)
    importResearch(argv.slice(i + 1).filter((a) => !a.startsWith('--')));
  else applyPrices();
}
