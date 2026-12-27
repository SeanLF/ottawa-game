import pace from "../transit/rules.json" with { type: "json" };
import { shutAt } from "../road/shut.ts";
import type { Spot } from "./places.ts";

/** He stands still at the side of the street with free hands, and may mean what comes there: where he is and which way he looks. Null while he walks fast, rides or does something else. */
type Him = Spot & { z: number; look: number };
export const hails: { him: Him | null } = { him: null };
interface Body extends Spot {
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
}
/** Once a driver has seen him look, he stops also when it comes past him and out of his view, unless he turns his back on it. */
export const NODS = -0.3;
const FAR = 45,
  BESIDE = 0.9,
  SEES = 0.6,
  PARTS = 6,
  LEVEL = 2,
  FIRM = 1.25;
/** How many metres it still has to go until its point `at` is beside him, or null when he does not hail it, or stands on a highway, where nothing stops for anybody: he looks at some part of it, it comes towards him or is beside him, and is no more than `away` metres to the side. With `side` only somebody on that side counts, 1 for its left. `sees` is how straight he has to look. */
export const hailed = (
  him: Him | null,
  { x, y, z, dx, dy, front, rear }: Body,
  at: number,
  away: number,
  side?: 1 | -1,
  sees = SEES,
): number | null => {
  if (!him || Math.abs(him.z - z) > LEVEL || shutAt(him.x, him.y, him.z)) return null;
  const ex = him.x - x,
    ey = him.y - y,
    along = ex * dx + ey * dy,
    off = ey * dx - ex * dy;
  if (Math.abs(off) < BESIDE || Math.abs(off) > away || (side && off * side < 0) || along > FAR || along < rear)
    return null;
  const c = Math.cos(him.look),
    s = Math.sin(him.look),
    step = (front - rear) / PARTS;
  for (let d = rear; d <= front + 0.01; d += step) {
    const tx = dx * d - ex,
      ty = dy * d - ey;
    if ((tx * c + ty * s) / (Math.hypot(tx, ty) || 1) > sees) return along - at;
  }
  return null;
};
/** The free road that makes the pace stop it there, or as soon as it can when he is already beside it: a little less than it needs at this speed, for else it would never slow down. */
export const eases = (v: number, left: number): number =>
  Math.max(left, (v * v) / (2 * FIRM * pace.ride.brake)) + pace.ride.gap;
