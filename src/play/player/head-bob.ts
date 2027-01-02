import { Vector3 } from "three";
import { smooth } from "../../base/core/easing.ts";
import { spring } from "../flying/flight-limbs.ts";
import type { Gait } from "./gait.ts";
import type { Air } from "./leaps.ts";

const HEAD = [
  [0.019, 0.31, 0.01, 0.03],
  [0.029, 0.42, 0.007, 0.17],
  [0.038, 0.44, 0.006, 0.07],
  [0.049, 0.46, 0.032, 0.02],
] as const;
const SEEN = 0.45,
  TURN = 2 * Math.PI;
export interface Sway {
  up: number;
  left: number;
}
export const sways = ({ now, old, mix, rung, phase }: Pick<Gait, "now" | "old" | "mix" | "rung" | "phase">): Sway => {
  const goes = now === "go" ? (old === "go" ? 1 : 1 - smooth(mix)) : old === "go" ? smooth(mix) : 0;
  if (!goes) return { up: 0, left: 0 };
  const low = Math.floor(rung),
    k = rung - low,
    [up, high, left, most] = HEAD[low].map((v, i) => v + ((HEAD[low + 1] ?? HEAD[low])[i] - v) * k);
  return {
    up: goes * SEEN * up * Math.cos(2 * TURN * (phase - high)),
    left: goes * SEEN * left * Math.cos(TURN * (phase - most)),
  };
};
export const eyes: { sway: Sway } = { sway: { up: 0, left: 0 } };

const PUSHES = 0.35,
  GIVES = 0.5,
  HARDEST = 14,
  LEFT = 0.35,
  FAR = 0.6,
  SOON = 12,
  NONE = new Vector3();
export const knees = () => {
  const bend = spring(13, 0.75),
    now = { eyes: 0, behind: 0 };
  let was: Air | null = null,
    trails = 0;
  return (dt: number, air: Air | null, feet: boolean): Readonly<typeof now> => {
    if (!feet) {
      was = null;
      bend.still();
    } else if (air && !was && air.jumped) bend.knock(0, -PUSHES * Math.max(0, air.up), 0);
    else if (!air && was) bend.knock(0, GIVES * Math.max(-HARDEST, Math.min(0, was.up)), 0);
    was = feet ? air : null;
    bend.step(NONE, dt);
    trails += ((was?.jumped ? Math.min(FAR, LEFT * was.over) : 0) - trails) * (1 - Math.exp(-SOON * dt));
    now.eyes = bend.at.y;
    now.behind = bend.at.y * 0.3 - trails;
    return now;
  };
};
