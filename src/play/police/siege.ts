import type { Folk } from "../../life/people/person.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { Point } from "../../place/buildings/interiors/plan.ts";
import table from "./siege.json" with { type: "json" };

export interface Siege {
  house: Inside;
  since: number;
  floor: number;
  crowd: Folk | null;
}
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
export const place = ({ x, y, out }: Post, k: number, rides = false): { x: number; y: number; face: number } => {
  const way = out + (k % 2 ? 1 : -1) * Math.min(WIDEST, OFF + Math.floor((k % ROW) / 2) * FAN),
    far = (rides ? table.rider : table.ring) + Math.floor(k / ROW) * BEHIND;
  return { x: x + Math.cos(way) * far, y: y + Math.sin(way) * far, face: Math.atan2(-Math.sin(way), -Math.cos(way)) };
};
export const watched = <T extends { at: Point }>(
  doors: readonly T[],
  him: { x: number; y: number },
  now: T | null,
): T | null => {
  const far = (d: T): number => Math.hypot(d.at[0] - him.x, d.at[1] - him.y),
    best = doors.reduce<T | null>((a, b) => (a && far(a) <= far(b) ? a : b), null);
  return now && best && doors.includes(now) && far(now) - far(best) < table.keeps ? now : best;
};
export const mayShoot = (t: number, settles: number, asked: number): number =>
  Math.max(t + settles, asked + table.patience);
export const due = (t: number, { since, last, on }: { since: number; last: number; on: number }): boolean =>
  t - since >= table.after && on < table.pair && (last < since || t - last < TOGETHER || t - last > table.after);
