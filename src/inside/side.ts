import type { Opening } from "./portal.ts";
import { spotOf } from "./lanes.ts";
import { type Lane, outOf, sideOf } from "./lanes.ts";
import sizes from "./doors.json" with { type: "json" };

const REACH = 7,
  ASIDE = 1;
export const THROUGH = 1.2;
export type Eye = readonly [number, number];
export const past = ({ door }: Pick<Lane, "door">, [x, y]: Eye): number => outOf(door, x, y) - sizes.front;
export const eyeOutside = (lane: Pick<Lane, "door">, eye: Eye): boolean => {
  const out = past(lane, eye);
  return out >= 0 && out < REACH && Math.abs(sideOf(lane.door, ...eye)) < lane.door.half + ASIDE;
};

export const opening = ({ door, high }: Lane, more: number): Opening => ({
  at: spotOf(door, 0, sizes.front + more),
  out: door.out,
  half: door.half,
  low: door.street,
  high: door.street + high,
});
