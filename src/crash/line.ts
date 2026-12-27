import type { Pose } from "../street/round.ts";
import raw from "./cars.json" with { type: "json" };

/** A spot on the line of a ride, and the way the line goes there. */
export interface OnLine {
  x: number;
  y: number;
  dx: number;
  dy: number;
}
interface Spot {
  x: number;
  y: number;
  face: number;
}
/** A way back: where its hind axle goes, and how far down the line it ends. */
export interface Home {
  way: Pose[];
  s: number;
}
const STEP = 0.25,
  /** Whoever stands on his line already still drives on a piece. */ LEAST = 4,
  { radius, looks, shunts, change, longest, off, askew } = raw.returns;
const turnOf = (face: number, on: OnLine): number => {
  const a = face - Math.atan2(on.dy, on.dx);
  return Math.atan2(Math.sin(a), Math.cos(a));
};
const alongOf = (p: Spot, on: OnLine): number => (p.x - on.x) * on.dx + (p.y - on.y) * on.dy,
  offOf = (p: Spot, on: OnLine): number => (p.y - on.y) * on.dx - (p.x - on.x) * on.dy;
/** Drives as a car does: the hind axle rolls, the nose follows the wheel. */
const rolls = (p: Spot, bend: number, way: 1 | -1): Pose => {
  const face = p.face + bend * STEP * way,
    mid = (p.face + face) / 2;
  return { x: p.x + Math.cos(mid) * STEP * way, y: p.y + Math.sin(mid) * STEP * way, face, way };
};
/** Back and forth with the wheel hard over, `part` radians each time, until it nearly faces down the line, and from there in a curve onto it. Without `part` at once in that curve. */
const tries = (
  from: Spot,
  line: (s: number) => OnLine,
  s: number,
  first: 1 | -1,
  part: number,
): (Home & { cost: number }) | null => {
  const out: Pose[] = [{ ...from, way: first }],
    most = Math.ceil(longest / STEP);
  let p: Spot = from,
    way = first,
    changes = 0;
  const goes = (bend: number, by: 1 | -1): void => {
    const next = rolls(p, bend, by);
    out.push(next);
    p = next;
    const on = line(s);
    s += alongOf(p, on);
  };
  while (part && Math.abs(turnOf(p.face, line(s))) > part * 0.6 && out.length < most) {
    for (let done = 0; done < part && Math.abs(turnOf(p.face, line(s))) > part * 0.3; done += STEP / radius)
      goes((-Math.sign(turnOf(p.face, line(s))) * way) / radius, way);
    way = way === 1 ? -1 : 1;
    changes += 1;
  }
  if (part && way === 1) changes -= 1;
  while (out.length < most) {
    const on = line(s);
    if (out.length > LEAST && Math.abs(offOf(p, on)) < off && Math.abs(turnOf(p.face, on)) < askew)
      return { way: out, s, cost: out.length * STEP + changes * change };
    const to = line(s + looks),
      far = Math.hypot(to.x - p.x, to.y - p.y) || 1,
      a = Math.atan2(to.y - p.y, to.x - p.x) - p.face,
      side = Math.cos(a) < 0 ? Math.sign(Math.sin(a) || 1) : Math.sin(a);
    goes(Math.max(-1 / radius, Math.min(1 / radius, (2 * side) / far)), 1);
  }
  return null;
};
/** How a car that stands somewhere after a crash gets back onto its line, or null when every way is blocked. `s` is about where on the line it stands. */
export const homeward = (
  from: Spot,
  line: (s: number) => OnLine,
  s: number,
  clear: (p: Pose) => boolean,
): Home | null => {
  for (let k = 0; k < 4; k += 1) s += alongOf(from, line(s));
  const all = [
    tries(from, line, s, 1, 0),
    ...shunts.flatMap((part) => [tries(from, line, s, 1, part), tries(from, line, s, -1, part)]),
  ]
    .filter((h) => h !== null)
    .sort((a, b) => a.cost - b.cost);
  return all.find(({ way }) => way.every((p, k) => k < 2 || k % 3 !== 0 || clear(p))) ?? null;
};
