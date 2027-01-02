import { frontOf, type Lane, outOf, sideOf, spotOf } from "./doorway-lanes.ts";
import type { Opening } from "./portal.ts";

const REACH = 7,
  ASIDE = 1;
export const THROUGH = 1.2;
export type Eye = readonly [number, number];
export const past = ({ door }: Pick<Lane, "door">, [x, y]: Eye): number => outOf(door, x, y) - frontOf(door);
export const eyeOutside = (lane: Pick<Lane, "door">, eye: Eye): boolean => {
  const out = past(lane, eye);
  return out >= 0 && out < REACH && Math.abs(sideOf(lane.door, ...eye)) < lane.door.half + ASIDE;
};

export const opening = ({ door, high }: Lane, more: number): Opening => ({
  at: spotOf(door, 0, frontOf(door) + more),
  out: door.out,
  half: door.half,
  head: door.head,
  spring: door.spring,
  low: door.street,
  high: door.street + high,
});
