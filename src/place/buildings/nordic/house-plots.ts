import type { Side } from "../houses/footprint-sides.ts";

export interface Plot {
  x: number;
  y: number;
  ux: number;
  uy: number;
  width: number;
  depth: number;
  seed: number;
  start: boolean;
  end: boolean;
  corner: boolean;
}
export const NARROW = 5,
  WIDE = 9;
const USUAL = 6.8,
  LEAST = 3.6,
  SQUARE = 0.5,
  ASKEW = 0.4;
export interface Stretch {
  side: number;
  from: number;
  to: number;
  row: boolean;
}
export const seedAt = (x: number, y: number): number => {
  const h = Math.imul(Math.round(x * 2) ^ 0x5bd1, 0x9e3779b1) ^ Math.imul(Math.round(y * 2) + 0x1f35, 0x85ebca6b);
  return ((h ^ (h >>> 15)) >>> 0) % 251;
};
const long = ({ a, b }: Pick<Side, "a" | "b">): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

export const split = (length: number, seed: number): number[] => {
  if (length < LEAST) return [];
  if (length < NARROW * 2) return [length];
  const n = Math.min(Math.floor(length / NARROW), Math.max(Math.ceil(length / WIDE), Math.round(length / USUAL))),
    room = Math.min(length / n - NARROW, WIDE - length / n);
  const turns = Array.from({ length: n }, (_, k) => Math.sin(seed * 1.7 + k * 2.4)),
    mean = turns.reduce((s, v) => s + v, 0) / n,
    most = Math.max(...turns.map((v) => Math.abs(v - mean)), 1e-6);
  return turns.map((v) => length / n + ((v - mean) / most) * room * 0.95);
};

const across = (sides: readonly Side[], from: number): { far: number; side: number } => {
  const { a, b } = sides[from],
    l = long(sides[from]),
    nx = -(b[1] - a[1]) / l,
    ny = (b[0] - a[0]) / l,
    x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2;
  let far = Infinity,
    side = -1;
  sides.forEach((s, k) => {
    if (k === from) return;
    const ex = s.b[0] - s.a[0],
      ey = s.b[1] - s.a[1],
      turn = nx * ey - ny * ex;
    if (Math.abs(turn) < 1e-6) return;
    const t = ((s.a[0] - x) * ey - (s.a[1] - y) * ex) / turn,
      u = ((s.a[0] - x) * ny - (s.a[1] - y) * nx) / turn;
    if (t > 0.1 && t < far && u >= 0 && u <= 1) {
      far = t;
      side = k;
    }
  });
  return { far, side };
};

const BESIDE = [0.9, 3],
  ALONG = [0.5, 2.5];
export const freeCorners = (sides: readonly Side[], solid: (x: number, y: number) => boolean): boolean[] =>
  sides.map((_, k) => {
    const { a, b } = sides[(k + 1) % sides.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      ux = (b[0] - a[0]) / l,
      uy = (b[1] - a[1]) / l;
    return !BESIDE.some((out) => ALONG.some((on) => solid(a[0] + ux * on + uy * out, a[1] + uy * on - ux * out)));
  });

export const plotsOf = (
  sides: readonly Side[],
  front: readonly boolean[],
  most: number,
  free: readonly boolean[] = sides.map(() => true),
): Plot[] => {
  const n = sides.length,
    deep = sides.map((_, k) => {
      const { far, side } = across(sides, k),
        half = side >= 0 && front[side] ? far / 2 : far;
      return Math.max(3, Math.min(most, half));
    });
  const corner = (k: number): boolean => {
    const s = sides[k],
      q = sides[(k + 1) % n];
    return (
      ((s.b[0] - s.a[0]) * (q.b[1] - q.a[1]) - (s.b[1] - s.a[1]) * (q.b[0] - q.a[0])) / (long(s) * long(q)) > SQUARE
    );
  };
  const flush = (k: number, depth: number): boolean => {
    const s = sides[k],
      q = sides[(k + 1) % n],
      along = ((s.b[0] - s.a[0]) * (q.b[0] - q.a[0]) + (s.b[1] - s.a[1]) * (q.b[1] - q.a[1])) / (long(s) * long(q));
    return corner(k) && along * depth < ASKEW;
  };
  return sides.flatMap((s, k): Plot[] => {
    if (!front[k]) return [];
    const p = (k + n - 1) % n,
      cut = front[p] && corner(p) && long(sides[p]) >= LEAST ? deep[p] : 0,
      l = long(s),
      ux = (s.b[0] - s.a[0]) / l,
      uy = (s.b[1] - s.a[1]) / l,
      widths = split(l - cut, seedAt(...s.a));
    let at = cut;
    return widths.map((width, m) => {
      const x = s.a[0] + ux * (at + width / 2),
        y = s.a[1] + uy * (at + width / 2);
      at += width;
      const last = m === widths.length - 1 && flush(k, deep[k]);
      return {
        x,
        y,
        ux,
        uy,
        width,
        depth: deep[k],
        seed: seedAt(x, y),
        start: m === 0 && cut === 0 && flush(p, deep[k]),
        end: last,
        corner: last && front[(k + 1) % n] && free[k],
      };
    });
  });
};

export const coveredBy = (sides: readonly Side[], side: number, p: Plot): Stretch[] => {
  const n = sides.length,
    s = sides[side],
    l = long(s),
    at = ((p.x - s.a[0]) * (s.b[0] - s.a[0]) + (p.y - s.a[1]) * (s.b[1] - s.a[1])) / l;
  const out: Stretch[] = [{ side, from: Math.max(0, at - p.width / 2), to: Math.min(l, at + p.width / 2), row: true }];
  const round = (k: number, end: boolean) => {
    const q = sides[k],
      m = long(q),
      square = Math.abs(p.ux * (q.b[1] - q.a[1]) - p.uy * (q.b[0] - q.a[0])) / m,
      reach = Math.min(m, p.depth / square);
    out.push({ side: k, from: end ? 0 : m - reach, to: end ? reach : m, row: false });
  };
  if (p.end) round((side + 1) % n, true);
  if (p.start) round((side + n - 1) % n, false);
  return out;
};
export const bare = (length: number, taken: readonly { from: number; to: number }[]): [number, number][] => {
  const out: [number, number][] = [];
  let at = 0;
  for (const { from, to } of [...taken].sort((p, q) => p.from - q.from)) {
    if (from - at > 0.05) out.push([at, from]);
    at = Math.max(at, to);
  }
  if (length - at > 0.05) out.push([at, length]);
  return out;
};
