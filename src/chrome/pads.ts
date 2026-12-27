import type { Family } from "../controls/family.ts";
import type { PadKey } from "../controls/resolve.ts";
import raw from "./pads.json" with { type: "json" };

export type Point = readonly [number, number];
/** One label beside the picture: the buttons it speaks of, and the points its line goes round so that it crosses no other button. */
export interface Lead {
  side: "left" | "right" | "top";
  keys: PadKey[];
  via?: readonly Point[];
}
export interface Part {
  /** The outline, x and y in turn, in the units of the picture. */ points: readonly number[];
  x: number;
  y: number;
  r: number /** The triggers look out from behind the shoulder. */;
  behind: boolean;
}
export const RISE = 40;
const same: Partial<Record<PadKey, PadKey>> = {
  Gamepad_LeftTriggerAxis: "Gamepad_LeftShoulder",
  Gamepad_RightTriggerAxis: "Gamepad_RightShoulder",
  Gamepad_LeftThumbstick: "Gamepad_Left2D",
  Gamepad_RightThumbstick: "Gamepad_Right2D",
};

const partAt = (outline: readonly number[], behind = false): Part => {
  const points = behind ? outline.map((v, n) => (n % 2 ? v - RISE : v)) : outline,
    xs = points.filter((_, n) => n % 2 === 0),
    ys = points.filter((_, n) => n % 2),
    [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { points, x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.max(x1 - x0, y1 - y0) / 2, behind };
};
export const padOf = (family: Family): { wide: number; high: number; leads: readonly Lead[] } => raw[family] as never;
/** Where a button lies on the controller of this family, or null when it has none. */
export const partOf = (family: Family, k: PadKey): Part | null => {
  const outline = (raw[family].shapes as Partial<Record<string, number[]>>)[same[k] ?? k];
  return outline ? partAt(outline, k.endsWith("TriggerAxis")) : null;
};
/** The outlines of a whole group: one line goes to the nearest of its buttons. */
export const outlineOf = (family: Family, keys: readonly PadKey[]): number[] =>
  keys.flatMap((k) => partOf(family, k)?.points ?? []);
/** Where a line that comes from there meets the outline. */
export const rim = (points: readonly number[], [x, y]: Point): Point => {
  let best: Point = [points[0], points[1]],
    least = Infinity;
  for (let n = 0; n < points.length; n += 2) {
    const far = Math.hypot(points[n] - x, points[n + 1] - y);
    if (far < least) {
      least = far;
      best = [points[n], points[n + 1]];
    }
  }
  return best;
};
