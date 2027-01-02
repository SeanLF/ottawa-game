import pace from "../../../life/public-transport/rules.json" with { type: "json" };
import { shutAt } from "../../ground/roads/road-closures.ts";
import type { Spot } from "./seat-registry.ts";

type Him = Spot & { z: number; look: number };
export const hails: { him: Him | null } = { him: null };
interface Body extends Spot {
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
}
export const NODS = -0.3;
const FAR = 45,
  BESIDE = 0.9,
  SEES = 0.6,
  PARTS = 6,
  LEVEL = 2,
  FIRM = 1.25;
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
export const eases = (v: number, left: number): number =>
  Math.max(left, (v * v) / (2 * FIRM * pace.ride.brake)) + pace.ride.gap;
