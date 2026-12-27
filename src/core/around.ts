import type { Post } from "./room";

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
    ring.forEach(([px, py], k) => {
      const [qx, qy] = ring[(k + 1) % ring.length],
        dx = qx - px,
        dy = qy - py,
        t = Math.max(0, Math.min(1, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy || 1))),
        near = { x: px + dx * t, y: py + dy * t, r: THICK };
      if (Math.hypot(near.x - x, near.y - y) < room) out.push(near);
    });
  }
  return out;
};
