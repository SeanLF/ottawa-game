import type { Post } from "../core/room.ts";

export type Tree = Post & { skirt?: number };
const PUSH = 11,
  DRAG = 1.6,
  STEER = 5,
  SPIN = 2.2,
  THICK = 0.8,
  MOST = 2.8,
  ME = 0.32;
interface Moving {
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
}
/** How wide a tree is for a person: its trunk, or the thick lower branches of a spruce. */
export const girth = ({ r, skirt = 0 }: Tree): number => Math.max(r, Math.min(MOST, skirt * THICK));
/** Trunks are hard. Thick low branches push back softly: they take the speed towards the tree and a little of the rest. Whoever rides is steered to the nearer side, so we slow down and slide round. */
export const brush = (trees: Iterable<Tree>, { x, y, vx, vy, face }: Moving, dt: number): Moving => {
  const give = 1 - Math.exp(-PUSH * dt);
  for (const p of trees) {
    const core = p.r + ME,
      wide = girth(p) + ME,
      dx = x - p.x,
      dy = y - p.y,
      far = Math.hypot(dx, dy),
      deep = wide - far;
    if (deep <= 0) continue;
    const nx = far > 0.01 ? dx / far : 1,
      ny = far > 0.01 ? dy / far : 0,
      hard = Math.max(0, core - far),
      soft = wide > core + 1e-6,
      inward = Math.min(0, vx * nx + vy * ny) * (soft && !hard ? give : 1),
      slow = soft ? Math.exp(-DRAG * dt * Math.min(1, deep / 0.5)) : 1;
    const hx = Math.cos(face),
      hy = Math.sin(face),
      side = hx * ny - hy * nx >= 0 ? 1 : -1,
      off = Math.acos(Math.max(-1, Math.min(1, hx * nx + hy * ny)));
    if (off > Math.PI / 2) face += side * Math.min(SPIN * dt, (off - Math.PI / 2) * (1 - Math.exp(-STEER * dt)));
    x += nx * (soft ? Math.max(hard, deep * give) : deep);
    y += ny * (soft ? Math.max(hard, deep * give) : deep);
    vx = (vx - nx * inward) * slow;
    vy = (vy - ny * inward) * slow;
  }
  return { x, y, vx, vy, face };
};
