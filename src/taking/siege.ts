import type { Folk } from "../people/folk";
import type { Inside } from "../inside";
import type { Point } from "../inside/plan.ts";
import table from "./siege.json" with { type: "json" };

/** He shot in this house and is still in it. `since` is his first shot there, `floor` how high he stands. */
export interface Siege {
  house: Inside;
  since: number;
  floor: number;
  crowd: Folk | null;
}
/** Where they wait: the middle of a door on the street, and the way out of it. */
export interface Post {
  x: number;
  y: number;
  out: number;
}
export const siege = table;
const FAN = 0.55,
  OFF = 0.3,
  WIDEST = 1.35,
  ROW = 6,
  BEHIND = 1.5,
  TOGETHER = 4;
/** The place of one of them before a door: a half circle round it, the first ones nearest to its middle, and all of them look at it. */
export const place = ({ x, y, out }: Post, k: number, rides = false): { x: number; y: number; face: number } => {
  const way = out + (k % 2 ? 1 : -1) * Math.min(WIDEST, OFF + Math.floor((k % ROW) / 2) * FAN),
    far = (rides ? table.rider : table.ring) + Math.floor(k / ROW) * BEHIND;
  return { x: x + Math.cos(way) * far, y: y + Math.sin(way) * far, face: Math.atan2(-Math.sin(way), -Math.cos(way)) };
};
/** The door they watch: the nearest one to him, but they do not run from one to the other for a few metres. */
export const watched = <T extends { at: Point }>(
  doors: readonly T[],
  him: { x: number; y: number },
  now: T | null,
): T | null => {
  const far = (d: T): number => Math.hypot(d.at[0] - him.x, d.at[1] - him.y),
    best = doors.reduce<T | null>((a, b) => (a && far(a) <= far(b) ? a : b), null);
  return now && best && doors.includes(now) && far(now) - far(best) < table.keeps ? now : best;
};
/** When one of those inside may shoot once he takes aim. `asked` is when he first asked for the weapon to be put away. */
export const mayShoot = (t: number, settles: number, asked: number): number =>
  Math.max(t + settles, asked + table.patience);
/** Whether one more comes in: two together some time after his first shot, and others for those who are down after the same time again. `last` is when the last one came. */
export const due = (t: number, { since, last, on }: { since: number; last: number; on: number }): boolean =>
  t - since >= table.after && on < table.pair && (last < since || t - last < TOGETHER || t - last > table.after);
