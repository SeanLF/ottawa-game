import type { Family } from "../../base/contracts/controls.ts";
import type { PadKey } from "../../base/contracts/controls.ts";
import raw from "./pads.json" with { type: "json" };

export type Point = readonly [number, number];
export interface Lead {
  side: "left" | "right" | "top";
  keys: PadKey[];
  via?: readonly Point[];
}
export interface Part {
  points: readonly number[];
  x: number;
  y: number;
  r: number;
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
export const partOf = (family: Family, k: PadKey): Part | null => {
  const outline = (raw[family].shapes as Partial<Record<string, number[]>>)[same[k] ?? k];
  return outline ? partAt(outline, k.endsWith("TriggerAxis")) : null;
};
export const outlineOf = (family: Family, keys: readonly PadKey[]): number[] =>
  keys.flatMap((k) => partOf(family, k)?.points ?? []);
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
