/** A stair that winds round a column beside a bridge. Angles are in radians against the clock from east; it climbs against the clock. */
export interface Spiral {
  id: number;
  x: number;
  y: number;
  inner: number;
  outer: number;
  low: number;
  high: number;
  n: number;
  from: number;
  turn: number /** The flat piece after the last step. */;
  flat: number /** Where it meets the edge of the bridge, the way along that edge, and half the width of the opening. */;
  door: [x: number, y: number, ux: number, uy: number, half: number];
}
type Spot = [x: number, y: number, z: number];
export interface Skin {
  at: number[];
  tint: number[];
}
const ROUND = Math.PI * 2,
  LIP = 0.55,
  SLACK = 0.06,
  RAIL = 1.08,
  /** Walls are felt at the height of his eyes, so a railing stops him up to here; the next turn is higher. */ TALL = 2.4,
  DEEP = 0.26,
  STEEL: Spot = [0.42, 0.45, 0.42],
  TREAD: Spot = [0.5, 0.49, 0.46],
  DARK: Spot = [0.2, 0.22, 0.21];
export const pointAt = (s: Spiral, r: number, a: number): [number, number] => [
  s.x + Math.cos(s.from + a) * r,
  s.y + Math.sin(s.from + a) * r,
];
/** The slope through the steps, at an angle from the foot. */
const slopeAt = (s: Spiral, a: number): number => s.low + (s.high - s.low) * Math.min(1, Math.max(0, a / s.turn));
const stepAt = (s: Spiral, a: number): number =>
  s.low + (s.high - s.low) * Math.min(1, (Math.floor((a / s.turn) * s.n + 1e-6) + 1) / s.n);
const doorway = (s: Spiral, x: number, y: number): boolean => {
  const [dx, dy, ux, uy, half] = s.door,
    along = (x - dx) * ux + (y - dy) * uy,
    nx = s.x - dx,
    ny = s.y - dy,
    l = Math.hypot(nx, ny),
    off = ((x - dx) * nx + (y - dy) * ny) / l;
  return Math.abs(along) <= half && off >= -SLACK && off <= l - s.inner;
};
/** The step under somebody whose feet are at this height: the highest one he can step on, or null where he passes below or beside it. */
export const stepOn = (s: Spiral, x: number, y: number, z: number): number | null => {
  const reach = z + LIP,
    r = Math.hypot(x - s.x, y - s.y);
  if (s.high <= reach && doorway(s, x, y)) return s.high;
  if (r < s.inner - SLACK || r > s.outer + SLACK) return null;
  const first = (((Math.atan2(y - s.y, x - s.x) - s.from) % ROUND) + ROUND) % ROUND;
  let best: number | null = null;
  for (let a = first; a <= s.turn + s.flat; a += ROUND) {
    const h = stepAt(s, a);
    if (h <= reach) best = h;
  }
  return best;
};
/** On it or right beside it, where whoever comes makes himself narrow. */
export const tightAt = (s: Spiral, x: number, y: number): boolean => Math.hypot(x - s.x, y - s.y) < s.outer + 1.2;
const guarded = (s: Spiral, a: number, r: number): boolean => {
  const [x, y] = pointAt(s, r, a),
    [dx, dy, ux, uy, half] = s.door;
  return (
    a <= s.turn ||
    r === s.inner ||
    Math.abs((x - dx) * ux + (y - dy) * uy) > half ||
    (x - dx) * (s.x - dx) + (y - dy) * (s.y - dy) > ((s.x - dx) ** 2 + (s.y - dy) ** 2) / 2
  );
};
const cuts = (s: Spiral, each: number): number[] => {
  const one = (s.turn / s.n) * each,
    up = Math.ceil(s.turn / one - 1e-6),
    on = Math.max(1, Math.ceil(s.flat / one));
  return [
    ...Array.from({ length: up }, (_, k) => k * one),
    ...Array.from({ length: on + 1 }, (_, k) => s.turn + (s.flat * k) / on),
  ];
};
/** The railings as walls at their own height: over and under them the way is free. */
export const railings = (s: Spiral): number[] => {
  const out: number[] = [],
    wall = (a: readonly number[], b: readonly number[], z: number) => {
      out.push(a[0], a[1], b[0], b[1], 0.01, TALL, z, -1);
    },
    at = cuts(s, 2);
  for (const r of [s.inner, s.outer])
    for (let k = 1; k < at.length; k += 1)
      if (guarded(s, (at[k - 1] + at[k]) / 2, r))
        wall(pointAt(s, r, at[k - 1]), pointAt(s, r, at[k]), slopeAt(s, at[k - 1]));
  wall(pointAt(s, s.inner, s.turn + s.flat), pointAt(s, s.outer, s.turn + s.flat), s.high);
  return out;
};
const quad = (h: Skin, a: Spot, b: Spot, c: Spot, d: Spot, tint: Spot): void => {
  for (const [x, y, z] of [a, b, c, a, c, d]) {
    h.at.push(x, z, -y);
    h.tint.push(...tint);
  }
};
const bar = (h: Skin, a: Spot, b: Spot, wide: number, tint: Spot): void => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    flat = Math.hypot(dx, dy),
    l = Math.hypot(flat, dz) || 1,
    n: Spot = flat > 0.01 ? [((-dy / flat) * wide) / 2, ((dx / flat) * wide) / 2, 0] : [wide / 2, 0, 0],
    u: Spot =
      flat > 0.01
        ? [(((-dx * dz) / (flat * l)) * wide) / 2, (((-dy * dz) / (flat * l)) * wide) / 2, ((flat / l) * wide) / 2]
        : [0, wide / 2, 0];
  const at = (p: Spot, s: number, t: number): Spot => [
      p[0] + n[0] * s + u[0] * t,
      p[1] + n[1] * s + u[1] * t,
      p[2] + n[2] * s + u[2] * t,
    ],
    ring = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
  ring.forEach(([s, t], k) => {
    const [q, w] = ring[(k + 1) % 4];
    quad(h, at(a, s, t), at(b, s, t), at(b, q, w), at(a, q, w), tint);
  });
};
/** Its steps, its two curved beams, its railings and the column with its arms, as triangles with a colour. */
export const wound = (s: Spiral): Skin => {
  const h: Skin = { at: [], tint: [] },
    one = s.turn / s.n,
    rise = (s.high - s.low) / s.n,
    at = cuts(s, 1),
    p = (r: number, a: number, z: number): Spot => [...pointAt(s, r, a), z];
  for (let k = 1; k < at.length; k += 1) {
    const a = at[k - 1],
      b = at[k],
      z = stepAt(s, a),
      lo = slopeAt(s, a),
      hi = slopeAt(s, b),
      mid = (a + b) / 2;
    quad(h, p(s.inner, a, z), p(s.outer, a, z), p(s.outer, b, z), p(s.inner, b, z), TREAD);
    quad(h, p(s.inner, a, lo - 0.1), p(s.inner, b, hi - 0.1), p(s.outer, b, hi - 0.1), p(s.outer, a, lo - 0.1), DARK);
    if (a < s.turn - one / 2)
      quad(h, p(s.outer, a, z - rise), p(s.inner, a, z - rise), p(s.inner, a, z), p(s.outer, a, z), STEEL);
    for (const r of [s.inner, s.outer]) {
      quad(h, p(r, a, lo - DEEP), p(r, b, hi - DEEP), p(r, b, hi + 0.14), p(r, a, lo + 0.14), STEEL);
      if (!guarded(s, mid, r)) continue;
      for (const up of [RAIL, 0.96, 0.22]) bar(h, p(r, a, lo + up), p(r, b, hi + up), up === RAIL ? 0.06 : 0.03, STEEL);
      const n = r === s.inner ? 1 : 3;
      for (let q = 0; q < n; q += 1) {
        const t = (q + 0.5) / n,
          z0 = lo + (hi - lo) * t;
        bar(h, p(r, a + (b - a) * t, z0 + 0.1), p(r, a + (b - a) * t, z0 + 0.96), 0.022, STEEL);
      }
      if ((k - 1) % 8 === 0) bar(h, p(r, a, lo), p(r, a, lo + RAIL), 0.055, STEEL);
    }
  }
  const end = s.turn + s.flat,
    [dx, dy, ux, uy, half] = s.door,
    nx = s.x - dx,
    ny = s.y - dy,
    l = Math.hypot(nx, ny),
    sill = (u: number, off: number): Spot => [
      dx + ux * u + (nx / l) * off,
      dy + uy * u + (ny / l) * off,
      s.high - 0.004,
    ],
    arc = l - Math.sqrt(s.outer ** 2 - half ** 2);
  quad(h, sill(-half, -0.1), sill(half, -0.1), sill(half, arc + 0.3), sill(-half, arc + 0.3), TREAD);
  for (const up of [RAIL, 0.22]) {
    bar(h, p(s.inner, end, s.high + up), p(s.outer, end, s.high + up), 0.045, STEEL);
    for (const u of [-half, half]) {
      const a = sill(u, -0.05),
        b = sill(u, arc);
      bar(h, [a[0], a[1], s.high + up], [b[0], b[1], s.high + up], 0.045, STEEL);
    }
  }
  for (let q = 1; q < 10; q += 1) {
    const r = s.inner + ((s.outer - s.inner) * q) / 10;
    bar(h, p(r, end, s.high + 0.1), p(r, end, s.high + RAIL), 0.022, STEEL);
  }
  for (let a = Math.PI / 4; a <= end; a += Math.PI / 2) {
    const z = slopeAt(s, a) - 0.18;
    bar(h, [s.x, s.y, z], p(s.outer, a, z), 0.11, STEEL);
  }
  const wide = 0.17,
    foot = s.low - 1;
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * ROUND,
      b = ((k + 1) / 12) * ROUND,
      e = (t: number, z: number): Spot => [s.x + Math.cos(t) * wide, s.y + Math.sin(t) * wide, z];
    quad(h, e(a, foot), e(b, foot), e(b, s.high), e(a, s.high), STEEL);
    quad(h, e(a, s.high), e(b, s.high), [s.x, s.y, s.high], [s.x, s.y, s.high], STEEL);
  }
  return h;
};
