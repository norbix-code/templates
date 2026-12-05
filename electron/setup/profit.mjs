// npm run profit: a rough profit estimate from the market prices.
//
// For every product it compares three numbers: what it costs to buy from China
// (AliExpress, landed), what the cheapest Lithuanian shop asks, and our price
// (npm run prices). Then it estimates a month at a few sales volumes.
// The result is docs/profit-estimate.md. Every assumption is at the top of
// this file and in the report: change them and run it again.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/norbix.mjs';
import { decide, packOf } from './prices.mjs';

// ── assumptions (rough, change freely) ──────────────────────────────────────
const A = {
  vat: 0.21, // Lithuanian VAT; shop prices and AliExpress prices (IOSS) include it
  paymentFee: 0.015, // card / bank-link fee, share of the order
  paymentFixed: 0.25, // per order, €
  parcelCost: 2.6, // what a locker parcel really costs the shop, €
  freeFrom: 75, // free delivery from this order value, €
  shippingCharged: 2.99, // what the customer pays below that, €
  originalsDiscount: 0.15, // ASSUMED buying price of an original board: LT retail minus 15% (no real distributor price yet)
  fixedCosts: 600, // a month: hosting, Norbix, accounting, packaging stock, €
  volumes: [50, 150, 400], // orders a month
  basketItems: 3, // lines in an average order
};

const catalog = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/catalog.json'), 'utf8'),
);
const market = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/seed/market-prices.json'), 'utf8'),
);
const rules = JSON.parse(
  readFileSync(path.join(ROOT, 'setup/norbix/pricing.json'), 'utf8'),
);
const eur = (c) => (c === null || c === undefined ? '–' : (c / 100).toFixed(2));

const rows = [];
for (const p of catalog.products)
  for (const v of p.variants) {
    const x = { sku: v.sku, product: p, variant: v, base: v.price };
    const d = decide(x, market, rules);
    const generic = rules.genericBrands.includes(p.brand);
    // China cost of the same item, clones included (for the "what if" column).
    const pack = packOf(v.title);
    const china = market.suppliers
      .filter((o) => o.sku === v.sku)
      .map((o) => {
        const pieces =
          Number(o.pack_qty ?? 1) > 20
            ? 1
            : Math.max(1, Number(o.pack_qty ?? 1));
        return {
          o,
          cost: Math.round(
            (((Number(o.price_eur) + Number(o.shipping_eur ?? 0)) / pieces) *
              pack +
              rules.handlingPerUnit) *
              100,
          ),
        };
      })
      .sort((a, b) => a.cost - b.cost)[0];
    // What we pay: the China cost for generic parts and originals sold there;
    // for an original branded board an ASSUMED distributor price.
    const assumed = !d.cost;
    const cost =
      d.cost ??
      (d.competitor
        ? Math.round(d.competitor.price_eur * 100 * (1 - A.originalsDiscount))
        : null);
    const profitNet = cost ? Math.round((d.price - cost) / (1 + A.vat)) : null;
    rows.push({
      sku: v.sku,
      name: `${p.title} · ${v.title}`,
      brand: p.brand,
      generic,
      price: d.price,
      lt: d.competitor ? Math.round(d.competitor.price_eur * 100) : null,
      ltSite: d.competitor?.site,
      china: china?.cost ?? null,
      chinaIsClone: china ? !china.o.original && !generic : false,
      cost,
      assumed,
      profitNet,
      marginPct: cost ? Math.round(((d.price - cost) / d.price) * 100) : null,
    });
  }

const known = rows.filter((r) => r.cost && !r.assumed);
const all = rows.filter((r) => r.cost);
const avg = (list, f) =>
  list.reduce((n, r) => n + f(r), 0) / Math.max(1, list.length);

// One average order: basketItems lines at the average price, the average margin.
// Two shops: the whole catalogue, and only the parts bought in China.
const profile = (list) => {
  const price = avg(list, (r) => r.price);
  return {
    price,
    margin: avg(list, (r) => (r.price - r.cost) / r.price),
    basket: price * A.basketItems,
  };
};
const mixes = [
  { name: 'Whole catalogue (originals at the assumed price)', ...profile(all) },
  { name: 'China-sourced parts only', ...profile(known) },
];
let { margin: avgMargin, basket } = mixes[0];
function month(orders) {
  const revenue = orders * basket; // incl. VAT
  const grossNet = (revenue * avgMargin) / (1 + A.vat);
  const shippingLoss =
    basket / 100 >= A.freeFrom
      ? A.parcelCost * 100
      : (A.parcelCost - A.shippingCharged) * 100;
  const fees = revenue * A.paymentFee + A.paymentFixed * 100 * orders;
  const profit = grossNet - fees - shippingLoss * orders - A.fixedCosts * 100;
  return {
    orders,
    revenue,
    grossNet,
    fees,
    shipping: shippingLoss * orders,
    profit,
  };
}

// ── the report ──────────────────────────────────────────────────────────────
const L = [];
L.push('# Electron: rough profit estimate');
L.push('');
L.push(
  `From the market prices of ${market.checkedAt} (\`setup/seed/market-prices.json\`) and the prices \`npm run prices\` set. Made by \`npm run profit\` (\`setup/profit.mjs\`); change the assumptions there and run it again. **A rough estimate to picture the business, not a forecast.**`,
);
L.push('');
L.push('## Assumptions');
L.push('');
L.push(
  `- Prices include ${A.vat * 100}% VAT; AliExpress prices to Lithuania include VAT too (IOSS), so the profit below is **without VAT**: (price − cost) / ${1 + A.vat}.`,
);
L.push(
  `- China cost = the cheapest AliExpress listing of the same item + its shipping, spread over its pack, + €${rules.handlingPerUnit.toFixed(2)} handling per unit. Most are search-result "from" prices; the real option can cost more.`,
);
L.push(
  `- **Original branded boards** (Arduino, Raspberry Pi, micro:bit, Adafruit, SparkFun…) are not sold as originals on AliExpress (Raspberry Pi resellers there even ask more than Lithuanian retail). Their buying price is **assumed** at Lithuanian retail − ${A.originalsDiscount * 100}%, until a real distributor price list is in. These rows are marked *assumed*.`,
);
L.push(
  `- Payments ${A.paymentFee * 100}% + €${A.paymentFixed.toFixed(2)} per order; a parcel really costs the shop €${A.parcelCost.toFixed(2)} (the customer pays €${A.shippingCharged} below €${A.freeFrom}); fixed costs €${A.fixedCosts} a month.`,
);
L.push('');
L.push('## A month, roughly');
L.push('');
for (const mix of mixes) {
  ({ margin: avgMargin, basket } = mix);
  L.push(`### ${mix.name}`);
  L.push('');
  L.push(
    `An average order: ${A.basketItems} items at €${eur(mix.price)} = **€${eur(basket)}**, average gross margin **${Math.round(avgMargin * 100)}%**.`,
  );
  L.push('');
  L.push(
    '| Orders a month | Sales (incl. VAT) | Gross profit (excl. VAT) | Payment fees | Parcels (shop pays − / keeps +) | Fixed costs | **Profit** |',
  );
  L.push('|---:|---:|---:|---:|---:|---:|---:|');
  for (const v of A.volumes) {
    const m = month(v);
    L.push(
      `| ${v} | €${eur(m.revenue)} | €${eur(m.grossNet)} | −€${eur(m.fees)} | ${m.shipping > 0 ? `−€${eur(m.shipping)}` : `+€${eur(-m.shipping)}`} | −€${A.fixedCosts.toFixed(2)} | **€${eur(m.profit)}** |`,
    );
  }
  L.push('');
}
L.push(
  `${all.length} of ${rows.length} items have a cost; ${known.length} of them a real China cost. **What it says:** branded boards bring sales but little profit (about 13%, and the buying price is a guess); the cheap generic parts from China earn 30–70% and pay for the shop. Push kits, sensors, motors and multi-packs.`,
);
L.push('');
L.push('## Per product: China cost, cheapest Lithuanian shop, our price');
L.push('');
L.push(
  'Sorted by what one sale earns. "China" is the cheapest AliExpress listing; ⚠ = not a confirmed original (a clone or an unverified reseller): never sold here as the original.',
);
L.push('');
L.push(
  '| Product | China € | Cheapest LT € | Our price € | Our cost € | Earn / sale € (excl. VAT) | Margin |',
);
L.push('|---|---:|---:|---:|---:|---:|---:|');
for (const r of [...rows].sort(
  (a, b) => (b.profitNet ?? -1e9) - (a.profitNet ?? -1e9),
))
  L.push(
    `| ${r.name} | ${eur(r.china)}${r.chinaIsClone ? ' ⚠' : ''} | ${eur(r.lt)}${r.ltSite ? ` (${r.ltSite})` : ''} | ${eur(r.price)} | ${eur(r.cost)}${r.assumed && r.cost ? ' *assumed*' : ''} | ${eur(r.profitNet)} | ${r.marginPct === null || r.marginPct === undefined ? '–' : `${r.marginPct}%`} |`,
  );
L.push('');
const out = path.join(ROOT, 'docs/profit-estimate.md');
writeFileSync(out, L.join('\n') + '\n');

for (const mix of mixes) {
  ({ margin: avgMargin, basket } = mix);
  console.log(
    `${mix.name}: order €${eur(basket)}, margin ${Math.round(avgMargin * 100)}%`,
  );
  for (const v of A.volumes) {
    const m = month(v);
    console.log(
      `${String(v).padStart(6)} orders/month: sales €${eur(m.revenue)}, profit about €${eur(m.profit)}`,
    );
  }
}
console.log(`→ ${out}`);
