import type { Outline } from "./around.ts";
import type { Span } from "./solid.ts";
import settings from "./around.json" with { type: "json" };

type Spot = readonly [along: number, aside: number, up: number];
type Interval = readonly [low: number, high: number];
const { piece, aside: ASIDE, gap: GAP } = settings,
  CELL = 16,
  NINE = 9,
  NONE: readonly Near[] = [];
const cut = (ring: readonly Spot[], axis: 0 | 1, at: number, way: 1 | -1): Spot[] =>
  ring.flatMap((b, k) => {
    const a = ring[(k || ring.length) - 1],
      from = (a[axis] - at) * way,
      to = (b[axis] - at) * way,
      u = from / (from - to),
      met: Spot[] =
        from < 0 === to < 0
          ? []
          : [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] as const];
    return to >= 0 ? [...met, b] : met;
  });
const heightsIn = (spots: readonly Spot[], from: number, to: number): Interval | null => {
  const left = cut(cut(cut(cut(spots, 0, from, 1), 0, to, -1), 1, -ASIDE, 1), 1, ASIDE, -1);
  if (!left.length) return null;
  const ups = left.map(([, , up]) => up);
  return [Math.min(...ups), Math.max(...ups)];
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
const cellsOf = (x0: number, y0: number, x1: number, y1: number): number[] => {
  const out: number[] = [];
  for (let i = cellAt(x0); i <= cellAt(x1); i += 1)
    for (let j = cellAt(y0); j <= cellAt(y1); j += 1) out.push(keyOf(i, j));
  return out;
};
interface Near {
  box: readonly [west: number, south: number, east: number, north: number];
  own: number[];
}
const nearOf = (ring: Outline): Near => {
  const xs = ring.map(([x]) => x),
    ys = ring.map(([, y]) => y);
  return {
    box: [Math.min(...xs) - ASIDE, Math.min(...ys) - ASIDE, Math.max(...xs) + ASIDE, Math.max(...ys) + ASIDE],
    own: [],
  };
};
const overlaps = ([west, south, east, north]: Near["box"], [x0, y0, x1, y1]: Near["box"]): boolean =>
  x1 >= west && x0 <= east && y1 >= south && y0 <= north;
const gridOf = (all: readonly Near[]): Map<number, Near[]> => {
  const cells = new Map<number, Near[]>();
  for (const one of all)
    for (const key of cellsOf(...one.box)) {
      const had = cells.get(key);
      if (had) had.push(one);
      else cells.set(key, [one]);
    }
  return cells;
};
const boxAt = (at: ArrayLike<number>, k: number): Near["box"] => [
  Math.min(at[k], at[k + 3], at[k + 6]),
  Math.min(at[k + 1], at[k + 4], at[k + 7]),
  Math.max(at[k], at[k + 3], at[k + 6]),
  Math.max(at[k + 1], at[k + 4], at[k + 7]),
];
export const nearRings = (at: ArrayLike<number>, rings: readonly Outline[]): number[][] => {
  const all = rings.map(nearOf),
    cells = gridOf(all);
  for (let k = 0; k < at.length; k += NINE) {
    const box = boxAt(at, k);
    for (const key of cellsOf(...box))
      for (const { own, box: around } of cells.get(key) ?? NONE)
        if (own.at(-1) !== k && overlaps(around, box)) own.push(k);
  }
  return all.map(({ own }) => own);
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
  const spot = (q: number): Spot => {
      const ox = at[k + q] - x,
        oy = at[k + q + 1] - y;
      return [ox * dx + oy * dy, oy * dx - ox * dy, at[k + q + 2]];
    },
    a = spot(0),
    b = spot(3),
    c = spot(6),
    near = Math.min(a[1], b[1], c[1]),
    off = Math.max(a[1], b[1], c[1]);
  if (near > ASIDE || off < -ASIDE) return;
  const many = found.length,
    low = Math.min(a[0], b[0], c[0]),
    high = Math.max(a[0], b[0], c[0]),
    first = Math.max(0, Math.floor((low / long) * many)),
    last = Math.min(many - 1, Math.floor((high / long) * many)),
    whole = first === last && low >= 0 && high <= long && near >= -ASIDE && off <= ASIDE;
  for (let p = first; p <= last; p += 1) {
    const heights: Interval | null = whole
      ? [Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])]
      : heightsIn([a, b, c], (p * long) / many, ((p + 1) * long) / many);
    if (heights) found[p].push(heights);
  }
};
export const crestOf = (at: ArrayLike<number>, ring: Outline, own: readonly number[]): (Span | null)[][] =>
  ring.map((a, n) => {
    const edge = edgeOf(a, ring[(n + 1) % ring.length]);
    for (const k of own) note(at, k, edge);
    return edge.found.map(joined);
  });
