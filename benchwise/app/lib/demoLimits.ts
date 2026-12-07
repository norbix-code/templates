// How many CVs the demo careers page still takes today: one per visitor (by
// network address) and one for everybody together. Every CV is one AI step,
// so these two numbers cap what the hosted demo can cost in a day.
//
// Counted in this server's memory: the demo runs as one small container, and
// a restart starting the day again is acceptable for a demo. A bigger app
// would keep these counters in Norbix.

export interface DayCounter {
  /** True and counted when this visitor and the whole demo are both under their limit. */
  take(visitor: string, perVisitor: number, total: number): boolean;
}

export function dayCounter(now: () => Date = () => new Date()): DayCounter {
  let day = '';
  let all = 0;
  const byVisitor = new Map<string, number>();
  return {
    take(visitor, perVisitor, total) {
      const today = now().toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        all = 0;
        byVisitor.clear();
      }
      const mine = byVisitor.get(visitor) ?? 0;
      if (mine >= perVisitor || all >= total) return false;
      byVisitor.set(visitor, mine + 1);
      all += 1;
      return true;
    },
  };
}

/** The visitor's address as the proxy in front of the demo reports it. */
export function visitorOf(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') ?? '';
  return (
    forwarded.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

/** One counter for this server. */
export const careersCounter = dayCounter();
