import type { Post } from "./room";
import { nearestPoint } from "./solid.ts";
import settings from "./around.json" with { type: "json" };

export type Outline = [number, number][];
interface Kept {
  ring: Outline;
  box: [number, number, number, number];
  stands: () => boolean;
}
const all: Kept[] = [],
  cells = new Map<string, Kept[]>(),
  none: readonly Kept[] = [],
  { cell, reach, thick } = settings,
  cellAt = (n: number): number => Math.floor(n / cell);
export const keepOut = (rings: Outline[], stands: () => boolean = () => true): void => {
  for (const ring of rings) {
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]),
      box: Kept["box"] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      one = { ring, box, stands },
      [ax, ay, bx, by] = box;
    all.push(one);
    for (let i = cellAt(ax - reach), end = cellAt(bx + reach); i <= end; i += 1)
      for (let j = cellAt(ay - reach), top = cellAt(by + reach); j <= top; j += 1) {
        const key = `${i},${j}`,
          found = cells.get(key);
        if (found) found.push(one);
        else cells.set(key, [one]);
      }
  }
};
export const around = (x: number, y: number, room: number): Post[] => {
  const out: Post[] = [],
    nearby = room <= reach ? (cells.get(`${cellAt(x)},${cellAt(y)}`) ?? none) : all;
  for (const {
    ring,
    box: [ax, ay, bx, by],
    stands,
  } of nearby) {
    if (x < ax - room || x > bx + room || y < ay - room || y > by + room || !stands()) continue;
    ring.forEach((from, k) => {
      const [px, py] = nearestPoint(from, ring[(k + 1) % ring.length], x, y);
      if (Math.hypot(px - x, py - y) < room) out.push({ x: px, y: py, r: thick });
    });
  }
  return out;
};
