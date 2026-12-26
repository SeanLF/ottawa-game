import table from "./poses.json" with { type: "json" };
import type { Kind } from "./loft.ts";

/** How an animal holds itself: the three bends of its neck, how far the head is turned to the side, how the body is tipped, how low it sits and how far its wings are open. Radians. */
export interface Held { turns: [number, number, number]; yaw: number; pitch: number; sit: number; open: number }
export type Stance = keyof (typeof table)["goose"];
const RAD = Math.PI / 180;
export const poseOf = (kind: Kind, stance: Stance): { turns: [number, number, number]; pitch: number } => { const { turns: [a, b, c], pitch } = table[kind][stance]; return { turns: [a * RAD, b * RAD, c * RAD], pitch: pitch * RAD }; };
const near = (from: number, to: number, share: number): number => from + (to - from) * share;
/** Goes over from how it holds itself to another stance; `pace` says how quickly, about so many times a second. */
export const eased = (now: Held, to: Held, pace: number, dt: number): Held => {
  const k = 1 - Math.exp(-pace * dt);
  return { turns: [near(now.turns[0], to.turns[0], k), near(now.turns[1], to.turns[1], k), near(now.turns[2], to.turns[2], k)], yaw: near(now.yaw, to.yaw, k), pitch: near(now.pitch, to.pitch, k), sit: near(now.sit, to.sit, k), open: near(now.open, to.open, k) };
};
