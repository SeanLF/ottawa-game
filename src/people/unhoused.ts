import type { Order } from "../folk.ts";
import type { Hold } from "./holds.ts";
import { KERB } from "./nightly.ts";
import type { Body, Pose } from "./pose.ts";
import { type Arm, flat, type Stance, stances } from "./stance.ts";

/** How far a body bends from the hips up, in degrees: ahead, to its left, to and fro with every two steps, and the head beyond that. */
export interface Bow {
  nod: number;
  roll: number;
  sways: number;
  head: number;
}
const HANDLE: Hold["arms"] = {
  l: [
    [0.2, -0.38, 0.43],
    [-0.2, -0.1, 0.97],
    [0, -1, -0.1],
  ],
  r: [
    [-0.2, -0.38, 0.43],
    [0.2, -0.1, 0.97],
    [0, -1, -0.1],
  ],
};
/** Somebody pushes a cart with what he owns. Somebody has an arm round the back of a friend and holds the hand that lies over the own shoulder; the friend leans on him and is unsteady. */
export const WALKS: Record<string, Hold & { bow?: Bow }> = {
  carts: { base: "walk", arms: HANDLE },
  "carts-stand": { base: "stand", most: 24, arms: HANDLE },
  helps: {
    base: "walk",
    arms: {
      r: [
        [-0.4, -0.3, -0.08],
        [-0.85, -0.1, 0.5],
        [0.3, 0, 0.9],
      ],
      l: [
        [0.13, -0.07, 0.21],
        [-0.35, 0.75, 0.55],
        [-0.7, 0.1, -0.7],
      ],
    },
  },
  "helps-stand": {
    base: "stand",
    most: 24,
    arms: {
      r: [
        [-0.4, -0.3, -0.08],
        [-0.85, -0.1, 0.5],
        [0.3, 0, 0.9],
      ],
      l: [
        [0.13, -0.07, 0.21],
        [-0.35, 0.75, 0.55],
        [-0.7, 0.1, -0.7],
      ],
    },
  },
  leans: {
    base: "walk",
    bow: { nod: 9, roll: 6, sways: 3, head: 16 },
    arms: {
      l: [
        [0.57, -0.06, 0.15],
        [0.45, -0.75, 0.45],
        [-0.3, -0.3, -0.9],
        [0.25, 0.5, -1],
      ],
    },
  },
  "leans-stand": {
    base: "stand",
    most: 24,
    bow: { nod: 9, roll: 6, sways: 0, head: 18 },
    arms: {
      l: [
        [0.57, -0.06, 0.15],
        [0.45, -0.75, 0.45],
        [-0.3, -0.3, -0.9],
        [0.25, 0.5, -1],
      ],
    },
  },
};
/** How far beside him the one goes who is held. */
export const HELD_AT = 0.42;
export const LOW = { huddles: { frames: 40, fps: 6, speed: 0 }, sleeps: { frames: 36, fps: 5, speed: 0 } } as const;
/** Who sits or lies on the ground: he stays there, whatever goes by. */
export const isLow = (act: string): boolean => act in LOW || act in KERB;
/** With a sleeping bag over the legs. */
export const isBedded = (act: string): boolean => act in LOW;
/** Who is held by the one he goes with, and never goes alone. */
export const isHeld = (act: string): boolean => act === "leans";
/** What each of these does when he has to stand on his own feet, because a game begins or nobody is with him any more. */
export const upright = (act: string): string | null =>
  isLow(act) ? "stand" : act === "leans" || act === "helps" || act === "carts" ? "walk" : null;
/** What somebody makes of an order who carries, holds or is held, or who is on the ground. Hands that hold somebody stay where they are, nobody lets a friend fall, and whoever sits or lies stays there unless he is hurt himself. */
export const heeds = (act: string, withFriend: boolean, told: Order | null): Order | null => {
  if (!told) return null;
  const { pace, to, from, keep, gone, into } = told,
    on = { pace, to, from, keep, gone, into };
  if (act === "shoulders") return { ...on, act };
  const hurt = told.ill !== undefined || told.lies === true;
  if (act in KERB) return hurt ? { ...told, act: told.act === "struck" ? "holds" : told.act } : null;
  if (isLow(act)) return hurt ? { act: "sleeps", ill: told.ill, lies: true, keep, gone } : null;
  if (hurt) return told;
  return isHeld(act) && withFriend ? null : act === "helps" ? { ...on, act } : told;
};
const LAP = (sign: 1 | -1): Arm => ({
    way: [-sign * 0.09, -0.36, 0.2],
    fingers: [-sign * 0.75, -0.25, 0.6],
    palm: [-sign * 0.2, -0.95, -0.2],
    pole: [sign * 0.7, -0.4, -0.5],
  }),
  BELLY = (sign: 1 | -1): Arm => ({
    way: [-sign * 0.1, 0.09, 0.33],
    fingers: [-sign * 0.85, 0, 0.5],
    palm: [0, -1, 0],
    pole: [sign * 0.8, 0.1, 0.2],
  });
const SITS: Stance = {
  hips: [0, 0.115, 0],
  low: [0, -14, 0],
  chest: [0, 3, 0],
  head: [0, 15, 0],
  l: LAP(1),
  r: LAP(-1),
  feet: { l: { ...flat(0.1, 0.93), tip: -7 }, r: { ...flat(-0.1, 0.93), tip: -7 } },
};
const LIES: Stance = {
  hips: [0, 0.12, 0],
  low: [0, -88, 0],
  chest: [0, -84, 0],
  head: [34, -66, 0],
  l: BELLY(1),
  r: BELLY(-1),
  feet: { l: { ...flat(0.09, 0.95), tip: -7 }, r: { ...flat(-0.09, 0.95), tip: -7 } },
};
/** The seat is the origin, the back is towards the wall; whoever sleeps lies with the head behind the origin. */
export const resting = (body: Body) => {
  const { of, solve, show } = stances(body),
    poses = { huddles: SITS, sleeps: LIES };
  const pose = (name: keyof typeof LOW, k: number): Pose => {
    const u = (k / LOW[name].frames) * Math.PI * 2,
      breath = Math.sin(u * 2),
      s = poses[name];
    return show(
      solve(
        {
          ...s,
          chest: [s.chest[0], s.chest[1] + 0.9 * breath, 0],
          head: name === "sleeps" ? s.head : [7 * Math.sin(u), s.head[1] + 1.5 * breath, 0],
        },
        "back",
      ),
    );
  };
  return { pose, of };
};
