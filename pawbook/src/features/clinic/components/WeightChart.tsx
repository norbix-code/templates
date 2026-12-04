// The pet's weight over its visits: a small line, oldest left. Drawn as SVG,
// no chart library.

import { formatDate } from '../text';
import type { Visit } from '../types';

export function WeightChart({ visits }: { visits: Visit[] }) {
  const points = visits
    .filter((v) => v.weight_kg)
    .sort((a, b) => a.date - b.date)
    .map((v) => ({ date: v.date, kg: v.weight_kg ?? 0 }));
  if (points.length < 2) return null;

  const W = 600;
  const H = 90;
  const pad = 14;
  const min = Math.min(...points.map((p) => p.kg));
  const max = Math.max(...points.map((p) => p.kg));
  const span = max - min || 1;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / (points.length - 1);
  const y = (kg: number) => H - pad - ((kg - min) / span) * (H - 2 * pad);
  const line = points.map((p, i) => `${x(i)},${y(p.kg)}`).join(' ');

  return (
    <figure className="mt-5 border-t border-border-token pt-4">
      <figcaption className="mb-1 flex justify-between text-xs text-fg-subtle">
        <span>Weight at each visit</span>
        <span>
          {min} – {max} kg
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-24 w-full"
        role="img"
        aria-label="Weight over time"
      >
        <polyline
          points={line}
          fill="none"
          stroke="var(--admin-primary)"
          strokeWidth="2.5"
        />
        {points.map((p, i) => (
          <circle
            key={p.date}
            cx={x(i)}
            cy={y(p.kg)}
            r="4"
            fill="var(--admin-primary)"
          >
            <title>
              {formatDate(p.date)}: {p.kg} kg
            </title>
          </circle>
        ))}
      </svg>
    </figure>
  );
}
