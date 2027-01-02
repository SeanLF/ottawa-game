interface BayRowBase {
  first: number;
  wide: number;
  from: number;
  to: number;
  look?: string;
  tone?: number[];
  deep?: number;
  bow?: number;
  edge?: number[];
  storeys?: { count: number; rise: number };
}
export type BayRow =
  (BayRowBase & { every: number; last: number }) | (BayRowBase & { every?: undefined; last?: undefined });

interface BaySpan {
  start: number;
  turn: number;
  long: number;
  low: number;
  top: number;
}

export const openingsIn = (rows: BayRow[], { start, turn, long, low, top }: BaySpan) =>
  rows.flatMap((r) => {
    const { count, rise } = r.storeys ?? { count: 1, rise: 0 };
    const across = r.every ? Math.floor((r.last - r.first) / r.every + 1.01) : 1;
    return Array.from({ length: count }, (_, level) => {
      const z0 = r.from + level * rise,
        z1 = r.to + level * rise;
      if (z0 <= low || z1 >= top) return [];
      return Array.from({ length: across }, (_, k) => {
        const u = (r.first + k * (r.every ?? 0) - start) * turn;
        return { r, u0: u - r.wide / 2, u1: u + r.wide / 2, z0, z1 };
      }).filter(({ u0, u1 }) => u0 > 0.1 && u1 < long - 0.1);
    }).flat();
  });
