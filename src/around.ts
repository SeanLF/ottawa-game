import type { Post } from "./room";

/** A model that stands in the open, not on the map as a house: its outline on the ground, closed, in metres on the map. */
export type Outline = [number, number][];
interface Kept { ring: Outline; box: [number, number, number, number] }
const all: Kept[] = [], THICK = 0.3;
export const keepOut = (rings: Outline[]): void => { for (const ring of rings) { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); all.push({ ring, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }); } };
/** The nearest piece of each wall within reach, as a post that holds a person off. */
export const around = (x: number, y: number, room: number): Post[] => {
  const out: Post[] = [];
  for (const { ring, box: [ax, ay, bx, by] } of all) {
    if (x < ax - room || x > bx + room || y < ay - room || y > by + room) continue;
    ring.forEach(([px, py], k) => {
      const [qx, qy] = ring[(k + 1) % ring.length], dx = qx - px, dy = qy - py, t = Math.max(0, Math.min(1, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy || 1))), near = { x: px + dx * t, y: py + dy * t, r: THICK };
      if (Math.hypot(near.x - x, near.y - y) < room) out.push(near);
    });
  }
  return out;
};
