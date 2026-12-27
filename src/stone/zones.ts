import { z } from "zod";
import kinds from "./kinds.json" with { type: "json" };
import data from "./zones.json" with { type: "json" };

const named = z.enum(kinds.map((k) => k.name) as [string, ...string[]]);
export const shape = z.object({
  turn: z.number(),
  base: named,
  zones: z.array(
    z.object({ name: z.string(), pattern: named, ring: z.array(z.tuple([z.number(), z.number()])).min(3) }),
  ),
});
/** So many patterns may lie over the base in one block. */
export const MOST = 4;
const FAR = 8,
  book = shape.parse(data),
  boxes = new Map(
    book.zones.map((q) => [
      q,
      [
        Math.min(...q.ring.map((p) => p[0])),
        Math.min(...q.ring.map((p) => p[1])),
        Math.max(...q.ring.map((p) => p[0])),
        Math.max(...q.ring.map((p) => p[1])),
      ],
    ]),
  );
export const kindOf = (name: string) => kinds.findIndex((k) => k.name === name);
/** Metres to the edge of a ring, positive inside. */
export const within = (ring: readonly (readonly [number, number])[], x: number, y: number): number => {
  let inside = false,
    best = Infinity;
  ring.forEach(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length],
      dx = bx - ax,
      dy = by - ay,
      t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    if (ay > y !== by > y && x < (dx * (y - ay)) / dy + ax) inside = !inside;
  });
  return inside ? best : -best;
};
export const base = kindOf(book.base),
  turn = (book.turn * Math.PI) / 180;
const near = (x0: number, y0: number, wide: number) =>
  book.zones.filter((q) => {
    const [a, b, c, d] = boxes.get(q)!;
    return a < x0 + wide + FAR && c > x0 - FAR && b < y0 + wide + FAR && d > y0 - FAR;
  });
/** All patterns that lie over the base in a square. */
export const patternsIn = (x0: number, y0: number, wide: number): number[] => [
  ...new Set(near(x0, y0, wide).map((q) => kindOf(q.pattern))),
];
/** The patterns over the base in a block, later ones on top, and for each point of its grid the metres inside each of them. */
export const zonesIn = (x0: number, y0: number, n: number, step: number): { over: number[]; side: Float32Array } => {
  const side = new Float32Array(n * n * MOST).fill(-FAR),
    wide = (n - 1) * step,
    over = patternsIn(x0, y0, wide).slice(0, MOST);
  for (const q of near(x0, y0, wide)) {
    const slot = over.indexOf(kindOf(q.pattern));
    if (slot < 0) continue;
    for (let k = 0; k < n * n; k += 1)
      side[k * MOST + slot] = Math.max(
        side[k * MOST + slot],
        Math.min(FAR, within(q.ring, x0 + (k % n) * step, y0 + Math.floor(k / n) * step)),
      );
  }
  return { over, side };
};
