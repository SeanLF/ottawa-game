/** The corners of a box round a part of a shape, in the metres of the shape. */
export interface Slab {
  low: readonly [number, number, number];
  high: readonly [number, number, number];
}
const CUTS = 3,
  FULL = 0.6,
  room = ({ low, high }: Slab): number => (high[0] - low[0]) * (high[1] - low[1]) * (high[2] - low[2]);
/** Boxes that fill a shape: one for what is compact, and three along its longest side where one would be mostly air, as with a lamp and its arm. */
export const slabs = (at: ArrayLike<number>, index: ArrayLike<number> | null): Slab[] => {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity],
    many = index ? index.length : at.length / 3,
    corner = (k: number): number => (index ? index[k] : k) * 3;
  for (let k = 0; k < many; k += 1)
    for (let a = 0; a < 3; a += 1) {
      const v = at[corner(k) + a];
      low[a] = Math.min(low[a], v);
      high[a] = Math.max(high[a], v);
    }
  if (!many) return [];
  const whole: Slab = { low: [low[0], low[1], low[2]], high: [high[0], high[1], high[2]] },
    long = [0, 1, 2].reduce((a, b) => (high[b] - low[b] > high[a] - low[a] ? b : a)),
    each = (high[long] - low[long]) / CUTS;
  if (each <= 0) return [whole];
  const cuts = Array.from({ length: CUTS }, () => ({
    low: [Infinity, Infinity, Infinity] as [number, number, number],
    high: [-Infinity, -Infinity, -Infinity] as [number, number, number],
  }));
  for (let k = 0; k < many; k += 3)
    for (let e = 0; e < 3; e += 1) {
      const a = corner(k + e),
        b = corner(k + ((e + 1) % 3)),
        from = at[a + long],
        way = at[b + long] - from;
      cuts.forEach((cut, n) => {
        const start = low[long] + each * n,
          ends = [(start - from) / way, (start + each - from) / way],
          t0 =
            way === 0 ? (from >= start - 1e-6 && from <= start + each + 1e-6 ? 0 : 2) : Math.max(0, Math.min(...ends)),
          t1 = way === 0 ? 1 : Math.min(1, Math.max(...ends));
        if (t0 > t1) return;
        for (const t of [t0, t1])
          for (let c = 0; c < 3; c += 1) {
            const v = at[a + c] + (at[b + c] - at[a + c]) * t;
            cut.low[c] = Math.min(cut.low[c], v);
            cut.high[c] = Math.max(cut.high[c], v);
          }
      });
    }
  const filled = cuts.filter((c) => c.low[0] <= c.high[0]);
  return filled.reduce((sum, c) => sum + room(c), 0) < room(whole) * FULL ? filled : [whole];
};
