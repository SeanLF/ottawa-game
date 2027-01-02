import { overPost, type Post } from "../../base/core/body-collision.ts";

export interface Contact {
  cause: "wall" | "post" | "tree" | "car";
  into: number;
  along: number;
  side: number;
  what?: string;
}
export interface Held {
  cause: Contact["cause"];
  x: number;
  y: number;
  at: number;
}
interface Going {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
const SOFT = 2,
  GLANCE = 0.45,
  PLACE = 3,
  LINGER = 3.5,
  ME = 0.32,
  SEEN = 1.5;

const met = (cause: Contact["cause"], nx: number, ny: number, { vx, vy }: Going): Contact => ({
  cause,
  into: Math.max(0, -(vx * nx + vy * ny)),
  along: Math.abs(vy * nx - vx * ny),
  side: Math.atan2(-ny, -nx),
});
export const atWall = (near: readonly number[], me: Going): Contact | null => {
  let best = SEEN,
    nx = 0,
    ny = 0;
  for (let k = 0; k < near.length; k += 4) {
    const ax = near[k],
      ay = near[k + 1],
      dx = near[k + 2] - ax,
      dy = near[k + 3] - ay,
      long = Math.hypot(dx, dy) || 1,
      u = Math.max(0, Math.min(1, ((me.x - ax) * dx + (me.y - ay) * dy) / long ** 2)),
      ox = me.x - ax - dx * u,
      oy = me.y - ay - dy * u,
      far = Math.hypot(ox, oy);
    if (far < best) {
      best = far;
      [nx, ny] = far > 0.02 ? [ox / far, oy / far] : [dy / long, -dx / long];
    }
  }
  return best < SEEN ? met("wall", nx, ny, me) : null;
};
export const atPost = (posts: Iterable<Post>, me: Going, lift = 0): Contact | null => {
  let best: Contact | null = null;
  for (const p of posts) {
    if (overPost(p, lift)) continue;
    const { x, y, r, skirt, what } = p,
      dx = me.x - x,
      dy = me.y - y,
      far = Math.hypot(dx, dy) || 1;
    if (far >= r + ME) continue;
    const c = met(skirt === undefined ? "post" : "tree", dx / far, dy / far, me);
    if (!best || c.into > best.into) best = what ? { ...c, cause: "car", what } : c;
  }
  return best;
};
export const atCar = (dx: number, dy: number, me: Going, what = "car"): Contact | null => {
  const far = Math.hypot(dx, dy);
  return far > 1e-4 ? { ...met("car", dx / far, dy / far, me), what } : null;
};

export const bumped = (
  held: readonly Held[],
  now: readonly Contact[],
  me: { x: number; y: number },
  at: number,
): { held: Held[]; felt: Contact | null } => {
  const kept = held.filter((h) => at - h.at < LINGER);
  let felt: Contact | null = null;
  for (const c of now) {
    const k = kept.findIndex((h) => h.cause === c.cause && Math.hypot(h.x - me.x, h.y - me.y) < PLACE),
      hard = c.into >= SOFT && c.into > c.along * GLANCE;
    if (k < 0 && !hard) continue;
    if (k < 0 && (!felt || c.into > felt.into)) felt = c;
    const next: Held = { cause: c.cause, x: me.x, y: me.y, at };
    if (k < 0) kept.push(next);
    else kept[k] = next;
  }
  return { held: kept, felt };
};
