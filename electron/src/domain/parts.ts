// A project's parts list: which variant each line is, what "Add all" takes
// (the part, or the first alternative in stock when the part is sold out),
// and what it all costs now (display only: the server prices the cart again).

import { findVariant } from './pricing.ts';
import type { BuildPart, BuildSummary, Catalog } from './types.ts';

export type Found = NonNullable<ReturnType<typeof findVariant>>;

export const inStock = (f: Found | undefined) =>
  (f?.variant.available ?? 0) > 0;

export interface PartLine {
  part: BuildPart;
  main: Found;
  alternatives: Found[];
  /** What "Add all" adds: the part, or an alternative when it is sold out. */
  pick: Found | undefined;
}

export function linesOf(catalog: Catalog, parts: BuildPart[]): PartLine[] {
  return parts.flatMap((part) => {
    const main = findVariant(catalog, part.sku);
    if (!main) return [];
    const alternatives = part.alternatives
      .map((sku) => findVariant(catalog, sku))
      .filter((x): x is Found => !!x);
    const pick = inStock(main) ? main : alternatives.find(inStock);
    return [{ part, main, alternatives, pick }];
  });
}

/** What the lines cost now: the pick, or the part when nothing is in stock. */
export const linesTotal = (lines: PartLine[]) =>
  lines.reduce(
    (n, l) => n + (l.pick ?? l.main).variant.price * l.part.quantity,
    0,
  );

/** A build's parts and the filament it used (one spool each). */
export const buildParts = (b: BuildSummary): BuildPart[] => [
  ...b.parts,
  ...b.filaments
    .filter((sku) => !b.parts.some((p) => p.sku === sku))
    .map((sku) => ({ sku, quantity: 1, alternatives: [] })),
];
