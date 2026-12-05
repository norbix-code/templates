// Spec filters for the shop's aisles (as electronics shops do: by connectivity,
// logic voltage, interface, programming language and memory). They are read
// from each product's tags and variant names, so a new product with the right
// tags appears in the right filters without code changes.

import type { Product } from './types.ts';

export interface Facet {
  key: string;
  title: string;
  options: { value: string; label: string }[];
  values: (p: Product) => string[];
}

const fromTags = (
  key: string,
  title: string,
  options: [string, string][],
): Facet => ({
  key,
  title,
  options: options.map(([value, label]) => ({ value, label })),
  values: (p) => options.map(([v]) => v).filter((v) => p.tags.includes(v)),
});

export const FACETS: Facet[] = [
  fromTags('connectivity', 'Connectivity', [
    ['wifi', 'Wi-Fi'],
    ['bluetooth', 'Bluetooth'],
    ['thread', 'Thread'],
    ['zigbee', 'Zigbee'],
  ]),
  fromTags('voltage', 'Logic voltage', [
    ['3v3', '3.3 V'],
    ['5v', '5 V'],
    ['6v', '6 V'],
    ['12v', '12 V'],
  ]),
  fromTags('interface', 'Interface', [
    ['i2c', 'I²C'],
    ['spi', 'SPI'],
    ['uart', 'UART'],
    ['pwm', 'PWM'],
    ['qwiic', 'Qwiic'],
    ['stemma-qt', 'STEMMA QT'],
    ['usb-c', 'USB-C'],
  ]),
  fromTags('language', 'Programming', [
    ['arduino-ide', 'Arduino IDE'],
    ['micropython', 'MicroPython'],
    ['python', 'Python'],
    ['makecode', 'MakeCode'],
    ['linux', 'Linux'],
    ['esp-idf', 'ESP-IDF'],
  ]),
  {
    key: 'memory',
    title: 'Memory (RAM)',
    options: ['2 GB', '3 GB', '4 GB', '8 GB', '16 GB'].map((v) => ({
      value: v,
      label: v,
    })),
    values: (p) =>
      p.variants
        .map((v) => v.title.match(/(\d+)\s?GB/)?.[1])
        .filter(Boolean)
        .map((n) => `${n} GB`),
  },
];

/** The facets that have at least one product in this list, with counts. */
export function facetCounts(products: Product[]) {
  return FACETS.map((f) => ({
    ...f,
    options: f.options
      .map((o) => ({
        ...o,
        count: products.filter((p) => f.values(p).includes(o.value)).length,
      }))
      .filter((o) => o.count > 0),
  })).filter((f) => f.options.length > 1);
}
