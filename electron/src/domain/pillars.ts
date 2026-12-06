// The shop's three paths. Every category and every blog post belongs to one:
// learn to solder, 3D print parts for your projects, build projects that put
// the two together.

import type { CategorySlug, Pillar } from './types.ts';

export interface PillarInfo {
  id: Pillar;
  title: string;
  verb: string;
  blurb: string;
  /** Categories in the mega menu and on the home page, in this order. */
  categories: CategorySlug[];
  /** Tailwind classes for the pillar's colour chip and cover tint. */
  chip: string;
  tint: string;
}

export const PILLARS: PillarInfo[] = [
  {
    id: 'solder',
    title: 'Learn to solder',
    verb: 'Solder',
    blurb:
      'An iron, solder and a first kit: a radio, a dice, a clock, a robot. Every kit is a lesson you finish in an evening.',
    categories: ['soldering', 'solder-kits'],
    chip: 'bg-[#fdebd9] text-[#9a3c0c]',
    tint: 'bg-[#fbeee2]',
  },
  {
    id: 'print',
    title: '3D print your parts',
    verb: 'Print',
    blurb:
      'Printers, filament and the small things that make a print a product: heat-set inserts, magnets, screws.',
    categories: ['3d-printers', 'filaments', '3d-printing-accessories'],
    chip: 'bg-[#e6e3fb] text-[#3f2fa8]',
    tint: 'bg-[#efedfb]',
  },
  {
    id: 'build',
    title: 'Build projects',
    verb: 'Build',
    blurb:
      'Boards, sensors, motors and modules for the garden, the garage, the sauna and your wrist, with a printed case.',
    categories: [
      'microcontrollers',
      'single-board-computers',
      'sensors',
      'modules',
      'motors-robotics',
      'learning-kits',
      'accessories',
    ],
    chip: 'bg-[#dfe9fd] text-[#1d3fa6]',
    tint: 'bg-[#e9effc]',
  },
];

export const pillarOf = (id: Pillar) =>
  PILLARS.find((p) => p.id === id) ?? PILLARS[2];

export const pillarOfCategory = (slug: string) =>
  PILLARS.find((p) => (p.categories as string[]).includes(slug)) ?? PILLARS[2];

/** Theme words a post can carry (shown as filter chips on /blog). */
export const THEMES: Record<string, string> = {
  basics: 'Basics',
  robots: 'Robots',
  home: 'At home',
  garden: 'Garden',
  garage: 'Garage',
  wearables: 'Wearables',
  gifts: 'Gifts',
};

/**
 * The paths the shop sells now: a path whose categories are all switched off
 * in Norbix (Product categories → a term's "On sale") is not shown.
 */
export const pillarsOnSale = (categories: { slug: string }[]) =>
  PILLARS.filter((p) =>
    (p.categories as string[]).some((slug) =>
      categories.some((c) => c.slug === slug),
    ),
  );
