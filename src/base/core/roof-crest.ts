import settings from "./nearby-outlines.json" with { type: "json" };
import type { Outline } from "./nearby-outlines.ts";
import type { Span } from "./solid-volume.ts";

type Spot = readonly [along: number, aside: number, up: number];
type Interval = readonly [low: number, high: number];
const { piece, aside: ASIDE, gap: GAP } = settings,
  CELL = 16,
  NINE = 9;
const cut = (ring: readonly Spot[], axis: 0 | 1, at: number, way: 1 | -1): Spot[] => {
  const out: Spot[] = [];
  for (let k = 0; k < ring.length; k += 1) {
    const a = ring[(k || ring.length) - 1],
      b = ring[k],
      from = (a[axis] - at) * way,
      to = (b[axis] - at) * way,
      u = from / (from - to);
    if (from < 0 !== to < 0) out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    if (to >= 0) out.push(b);
  }
  return out;
};
const heightsIn = (spots: readonly Spot[], from: number, to: number): Interval | null => {
  let left = cut(spots, 0, from, 1);
  left = cut(left, 0, to, -1);
  left = cut(left, 1, -ASIDE, 1);
  left = cut(left, 1, ASIDE, -1);
  if (!left.length) return null;
  let low = Infinity,
    high = -Infinity;
  for (let k = 0; k < left.length; k += 1) {
    low = Math.min(low, left[k][2]);
    high = Math.max(high, left[k][2]);
  }
  return [low, high];
};
const joined = (all: Interval[]): Span | null => {
  if (!all.length) return null;
  all.sort((a, b) => a[0] - b[0]);
  let [bottom, top] = all[0];
  for (const [low, high] of all) if (low <= top + GAP) top = Math.max(top, high);
  return { bottom, top };
};
const piecesOf = (long: number): number => Math.max(1, Math.ceil(long / piece));
const keyOf = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768,
  cellAt = (n: number): number => Math.floor(n / CELL);
interface Near {
  box: readonly [west: number, south: number, east: number, north: number];
  own: number[];
}
const nearOf = (ring: Outline): Near => {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let k = 0; k < ring.length; k += 1) {
    const x = ring[k][0],
      y = ring[k][1];
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return {
    box: [x0 - ASIDE, y0 - ASIDE, x1 + ASIDE, y1 + ASIDE],
    own: [],
  };
};
const overlaps = ([west, south, east, north]: Near["box"], [x0, y0, x1, y1]: Near["box"]): boolean =>
  x1 >= west && x0 <= east && y1 >= south && y0 <= north;
const gridOf = (all: readonly Near[]): Map<number, Near[]> => {
  const cells = new Map<number, Near[]>();
  for (let n = 0; n < all.length; n += 1) {
    const one = all[n],
      [west, south, east, north] = one.box;
    for (let i = cellAt(west); i <= cellAt(east); i += 1)
      for (let j = cellAt(south); j <= cellAt(north); j += 1) {
        const key = keyOf(i, j),
          had = cells.get(key);
        if (had) had.push(one);
        else cells.set(key, [one]);
      }
  }
  return cells;
};
const noteNear = (at: ArrayLike<number>, k: number, cells: Map<number, Near[]>): void => {
  const x0 = Math.min(at[k], at[k + 3], at[k + 6]),
    y0 = Math.min(at[k + 1], at[k + 4], at[k + 7]),
    x1 = Math.max(at[k], at[k + 3], at[k + 6]),
    y1 = Math.max(at[k + 1], at[k + 4], at[k + 7]),
    box: Near["box"] = [x0, y0, x1, y1];
  for (let i = cellAt(x0); i <= cellAt(x1); i += 1)
    for (let j = cellAt(y0); j <= cellAt(y1); j += 1) {
      const found = cells.get(keyOf(i, j));
      if (!found) continue;
      for (let q = 0; q < found.length; q += 1) {
        const one = found[q];
        if (one.own[one.own.length - 1] !== k && overlaps(one.box, box)) one.own.push(k);
      }
    }
};
export const nearRings = (at: ArrayLike<number>, rings: readonly Outline[]): number[][] => {
  const all: Near[] = [];
  for (let k = 0; k < rings.length; k += 1) all.push(nearOf(rings[k]));
  const cells = gridOf(all);
  for (let k = 0; k < at.length; k += NINE) noteNear(at, k, cells);
  const out: number[][] = [];
  for (let k = 0; k < all.length; k += 1) out.push(all[k].own);
  return out;
};
interface Edge {
  x: number;
  y: number;
  dx: number;
  dy: number;
  long: number;
  found: Interval[][];
}
const edgeOf = ([ax, ay]: Outline[number], [bx, by]: Outline[number]): Edge => {
  const long = Math.hypot(bx - ax, by - ay) || 1;
  return {
    x: ax,
    y: ay,
    dx: (bx - ax) / long,
    dy: (by - ay) / long,
    long,
    found: Array.from({ length: piecesOf(long) }, () => []),
  };
};
const note = (at: ArrayLike<number>, k: number, { x, y, dx, dy, long, found }: Edge): void => {
  const ax = at[k] - x,
    ay = at[k + 1] - y,
    a0 = ax * dx + ay * dy,
    a1 = ay * dx - ax * dy,
    a2 = at[k + 2],
    bx = at[k + 3] - x,
    by = at[k + 4] - y,
    b0 = bx * dx + by * dy,
    b1 = by * dx - bx * dy,
    b2 = at[k + 5],
    cx = at[k + 6] - x,
    cy = at[k + 7] - y,
    c0 = cx * dx + cy * dy,
    c1 = cy * dx - cx * dy,
    c2 = at[k + 8],
    near = Math.min(a1, b1, c1),
    off = Math.max(a1, b1, c1);
  if (near > ASIDE || off < -ASIDE) return;
  const many = found.length,
    low = Math.min(a0, b0, c0),
    high = Math.max(a0, b0, c0),
    first = Math.max(0, Math.floor((low / long) * many)),
    last = Math.min(many - 1, Math.floor((high / long) * many)),
    whole = first === last && low >= 0 && high <= long && near >= -ASIDE && off <= ASIDE;
  if (whole) {
    found[first].push([Math.min(a2, b2, c2), Math.max(a2, b2, c2)]);
    return;
  }
  const tri: Spot[] = [
    [a0, a1, a2],
    [b0, b1, b2],
    [c0, c1, c2],
  ];
  for (let p = first; p <= last; p += 1) {
    const heights: Interval | null = heightsIn(tri, (p * long) / many, ((p + 1) * long) / many);
    if (heights) found[p].push(heights);
  }
};
export const crestOf = (at: ArrayLike<number>, ring: Outline, own: readonly number[]): (Span | null)[][] => {
  const out: (Span | null)[][] = [];
  for (let n = 0; n < ring.length; n += 1) {
    const edge = edgeOf(ring[n], ring[(n + 1) % ring.length]);
    for (let q = 0; q < own.length; q += 1) note(at, own[q], edge);
    const spans: (Span | null)[] = [];
    for (let p = 0; p < edge.found.length; p += 1) spans.push(joined(edge.found[p]));
    out.push(spans);
  }
  return out;
};
