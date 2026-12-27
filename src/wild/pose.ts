import table from "./poses.json" with { type: "json" };
import type { Kind } from "./loft.ts";

/** How an animal holds itself: the three bends of its neck, how far the head is turned to the side, how the body is tipped, how low it sits and how far its wings are open. Radians. */
export interface Held {
  turns: [number, number, number];
  yaw: number;
  pitch: number;
  sit: number;
  open: number /** The bends of a tail that hangs behind like a neck. */;
  tail: [number, number, number];
}
export type Stance =
  | "up"
  | "stand"
  | "walk"
  | "graze"
  | "rest"
  | "swim"
  | "dabble"
  | "hiss"
  | "peck"
  | "fly"
  | "climb"
  | "brake"
  | "run"
  | "rummage"
  | "warn"
  | "dive";
type Bends = [number, number, number];
interface Row {
  turns: Bends;
  pitch: number;
  tail?: Bends;
}
const RAD = Math.PI / 180,
  STILL: Bends = [0, 0, 0],
  poses = table as unknown as Record<Kind, Partial<Record<Stance, Row>> & { stand: Row }>,
  bent = ([a, b, c]: Bends): Bends => [a * RAD, b * RAD, c * RAD];
/** What a kind never does it does standing. */
export const poseOf = (kind: Kind, stance: Stance): { turns: Bends; pitch: number; tail: Bends } => {
  const { turns, pitch, tail = STILL } = poses[kind][stance] ?? poses[kind].stand;
  return { turns: bent(turns), pitch: pitch * RAD, tail: bent(tail) };
};
const near = (from: number, to: number, share: number): number => from + (to - from) * share;
/** Goes over from how it holds itself to another stance; `pace` says how quickly, about so many times a second. */
export const eased = (now: Held, to: Held, pace: number, dt: number): Held => {
  const k = 1 - Math.exp(-pace * dt),
    all = (a: Bends, b: Bends): Bends => [near(a[0], b[0], k), near(a[1], b[1], k), near(a[2], b[2], k)];
  return {
    turns: all(now.turns, to.turns),
    tail: all(now.tail, to.tail),
    yaw: near(now.yaw, to.yaw, k),
    pitch: near(now.pitch, to.pitch, k),
    sit: near(now.sit, to.sit, k),
    open: near(now.open, to.open, k),
  };
};
