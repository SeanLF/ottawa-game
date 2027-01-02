import type { Post, Topped } from "./body-collision.ts";
import settings from "./nearby-outlines.json" with { type: "json" };
import { crestOf, nearRings } from "./roof-crest.ts";
import { nearestPoint, type Span } from "./solid-volume.ts";

export type Outline = [number, number][];
interface Kept {
  ring: Outline;
  box: [number, number, number, number];
  stands: () => boolean;
  crest: Span[][] | null;
}
export type Crown = (shape: ArrayLike<number>) => Promise<void>;
const all: Kept[] = [],
  cells = new Map<string, Kept[]>(),
  none: readonly Kept[] = [],
  { cell, reach, thick, foot, bite } = settings,
  UNDRAWN: Span = { bottom: -Infinity, top: Infinity },
  cellAt = (n: number): number => Math.floor(n / cell);
const filled = (crest: (Span | null)[][]): Span[][] | null => {
  const pieces = crest.flat(),
    known = pieces.flatMap((p, k) => (p ? [{ ...p, k }] : []));
  if (!known.length) return null;
  const bottom = Math.min(...known.map((p) => p.bottom)) - foot,
    apart = (a: number, b: number): number => Math.min(Math.abs(a - b), pieces.length - Math.abs(a - b)),
    nearest = (k: number): Span => known.reduce((best, p) => (apart(p.k, k) < apart(best.k, k) ? p : best));
  let k = -1;
  return crest.map((edge) =>
    edge.map(() => {
      k += 1;
      return { bottom, top: nearest(k).top };
    }),
  );
};
const rest = (): Promise<void> =>
  new Promise((go) => {
    setTimeout(go);
  });
const crowning = (own: readonly Kept[]): Crown => {
  let turn = 0;
  return async (shape) => {
    turn += 1;
    const mine = turn,
      near = nearRings(
        shape,
        own.map(({ ring }) => ring),
      );
    let since = performance.now();
    for (const [k, one] of own.entries()) {
      one.crest = filled(crestOf(shape, one.ring, near[k]));
      if (performance.now() - since < bite) continue;
      await rest();
      if (turn !== mine) return;
      since = performance.now();
    }
  };
};
export const keepOut = (rings: Outline[], stands: () => boolean = () => true): Crown => {
  const own = rings.map((ring): Kept => {
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]);
    return { ring, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], stands, crest: null };
  });
  for (const one of own) {
    const [ax, ay, bx, by] = one.box;
    all.push(one);
    for (let i = cellAt(ax - reach), end = cellAt(bx + reach); i <= end; i += 1)
      for (let j = cellAt(ay - reach), top = cellAt(by + reach); j <= top; j += 1) {
        const key = `${i},${j}`,
          found = cells.get(key);
        if (found) found.push(one);
        else cells.set(key, [one]);
      }
  }
  return crowning(own);
};
export const around = (x: number, y: number, room: number): Topped<Post>[] => {
  const out: Topped<Post>[] = [],
    nearby = room <= reach ? (cells.get(`${cellAt(x)},${cellAt(y)}`) ?? none) : all;
  for (const {
    ring,
    box: [ax, ay, bx, by],
    stands,
    crest,
  } of nearby) {
    if (x < ax - room || x > bx + room || y < ay - room || y > by + room || !stands()) continue;
    ring.forEach((from, k) => {
      const to = ring[(k + 1) % ring.length],
        [px, py] = nearestPoint(from, to, x, y);
      if (Math.hypot(px - x, py - y) >= room) return;
      const edge = crest?.[k],
        share = Math.hypot(px - from[0], py - from[1]) / (Math.hypot(to[0] - from[0], to[1] - from[1]) || 1),
        span = edge?.[Math.min(edge.length - 1, Math.floor(share * edge.length))] ?? UNDRAWN;
      out.push({ x: px, y: py, r: thick, span });
    });
  }
  return out;
};
