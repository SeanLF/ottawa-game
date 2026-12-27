import { abutments } from "../bridge/abutment.ts";
import type { Deck } from "../bridge/decks";
import { across, parapets } from "../bridge/parapet.ts";

type Part = Pick<Deck, "rings" | "truss" | "roads" | "open">;
type Spot = readonly [x: number, y: number, z: number, ...rest: number[]];
const UNDER = 1.15,
  SEEN = 1.6,
  TALL = 2.4,
  THIN = 0.24,
  LEVEL = 1.8;
const crosses = (a: Spot, b: Spot, c: Spot, d: Spot): boolean => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    ex = d[0] - c[0],
    ey = d[1] - c[1],
    k = dx * ey - dy * ex;
  if (Math.abs(k) < 1e-9) return false;
  const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / k,
    u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / k;
  return (
    t >= -0.02 && t <= 1.02 && u >= 0 && u <= 1 && Math.abs(a[2] + (b[2] - a[2]) * t - c[2] - (d[2] - c[2]) * u) < LEVEL
  );
};
/** The walls under the ends of a bridge, from the ground up to the road: they stop whoever walks below it, and nobody on it. */
export const endsOf = (decks: readonly Pick<Deck, "rings">[]): number[] =>
  decks
    .flatMap(({ rings }) => rings.flatMap(abutments))
    .flatMap(({ front, piers }) => (front ? [front, ...piers] : piers))
    .flatMap(([a, b]) => {
      const low = Math.min(a[3], b[3]),
        high = Math.min(a[2], b[2]) - UNDER - low;
      return high > SEEN ? [a[0], a[1], b[0], b[1], 0.01, high, low, -1] : [];
    });
export const railsOf = (decks: readonly Part[]): Float32Array => {
  const list: number[] = [],
    roads = decks.flatMap((d) =>
      d.roads.flatMap(({ line }) => line.slice(1).map((b, k): [Spot, Spot] => [line[k], b])),
    );
  const wide = 40,
    near = new Map<string, [Spot, Spot][]>(),
    key = (x: number, y: number) => `${Math.floor(x / wide)},${Math.floor(y / wide)}`;
  for (const r of roads)
    for (const cell of new Set([
      key(r[0][0], r[0][1]),
      key(r[1][0], r[1][1]),
      key((r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2),
    ]))
      near.set(cell, [...(near.get(cell) ?? []), r]);
  const open = (a: Spot, b: Spot) =>
    [...new Set([key(a[0], a[1]), key(b[0], b[1])])].some((cell) =>
      near.get(cell)?.some(([c, d]) => crosses(a, b, c, d)),
    );
  for (const d of decks) {
    for (const [n, ring] of d.rings.entries())
      for (const [a, b] of parapets(ring, n ? [] : d.open)) {
        if (!open(a, b) && !across(d.roads, a, b))
          list.push(a[0], a[1], b[0], b[1], 0.01, TALL, Math.min(a[2], b[2]), -1);
      }
    for (const [ax, ay, bx, by, low, high] of d.truss)
      if (high - low > 3.5)
        for (const [x, y] of [
          [ax, ay],
          [bx, by],
        ])
          list.push(
            x - THIN,
            y,
            x + THIN,
            y,
            0.01,
            high - low,
            low,
            -1,
            x,
            y - THIN,
            x,
            y + THIN,
            0.01,
            high - low,
            low,
            -1,
          );
  }
  return new Float32Array(list);
};
