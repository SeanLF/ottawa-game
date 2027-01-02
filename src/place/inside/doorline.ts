import sizes from "./doors.json" with { type: "json" };
import type { Door, Point } from "./plan.ts";

const LEVEL = 0.2;
export const spotOf = (d: Door, side: number, out: number): Point => [
  d.at[0] + d.out[1] * side + d.out[0] * out,
  d.at[1] - d.out[0] * side + d.out[1] * out,
];
export const openOf = (d: Door): number => d.open ?? sizes.open;
export const walledAt = (d: Door, floor: number): boolean => Math.abs(floor - d.street) >= LEVEL;
