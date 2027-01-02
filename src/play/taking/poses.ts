import type { Body, Pose } from "../../life/people/pose.ts";
import { ease, facing, flat, type Stance, stances, STILL } from "../../life/people/stance.ts";

export const ACTS = {
  hail: { frames: 36, fps: 16, speed: 0 },
  catches: { frames: 18, fps: 14, speed: 0 },
} as const;
export type Act = keyof typeof ACTS;
const HAIL: Stance = {
  ...STILL,
  chest: [6, 1, 0],
  head: [4, -4, 0],
  r: { way: [-0.13, 0.33, 0.26], fingers: [0.05, 0.98, 0.1], palm: [0, -0.1, 1], pole: [-0.8, -0.4, 0.2] },
  feet: { l: flat(0.1, 0.08), r: flat(-0.11, -0.1) },
};
const HAND: Stance = {
  ...STILL,
  hips: [0, -0.03, 0.05],
  chest: [10, 10, 0],
  head: [0, 8, 0],
  r: { way: [0.06, 0.02, 0.5], fingers: [0.05, -0.12, 0.98], palm: [0, -1, -0.1], pole: [-0.5, -0.8, 0] },
  feet: { l: flat(0.1, 0.22), r: flat(-0.11, -0.16, 18) },
};

export const officer = (body: Body) => {
  const { of, solve, between, show } = stances(body),
    still = solve(STILL),
    hail = solve(HAIL),
    hand = solve(HAND);
  const pose = (name: Act, k: number): Pose => {
    const u = k / ACTS[name].frames;
    if (name === "catches") return show(between(still, hand, ease(0, 0.5, u)));
    const s = between(hail, hail, 0),
      sway = Math.sin(u * Math.PI * 4);
    s.arms[1].way.x += 0.035 * sway;
    s.head.multiply(facing([2 * sway, 0, 0]));
    return show(s);
  };
  return { pose, of };
};
