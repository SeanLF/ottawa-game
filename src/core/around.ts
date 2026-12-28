import type { Post } from "./room";
import { nearestPoint } from "./solid.ts";

export type Outline = [number, number][];
interface Kept {
  ring: Outline;
  box: [number, number, number, number];
  stands: () => boolean;
}
const all: Kept[] = [],
  THICK = 0.3;
export const keepOut = (rings: Outline[], stands: () => boolean = () => true): void => {
  for (const ring of rings) {
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]);
    all.push({ ring, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], stands });
  }
};
export const around = (x: number, y: number, room: number): Post[] => {
  const out: Post[] = [];
  for (const {
    ring,
    box: [ax, ay, bx, by],
    stands,
  } of all) {
    if (x < ax - room || x > bx + room || y < ay - room || y > by + room || !stands()) continue;
    ring.forEach((from, k) => {
      const [px, py] = nearestPoint(from, ring[(k + 1) % ring.length], x, y);
      if (Math.hypot(px - x, py - y) < room) out.push({ x: px, y: py, r: THICK });
    });
  }
  return out;
};
