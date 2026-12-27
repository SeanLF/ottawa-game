import { Vector3 } from "three";
import type { Body, Pose } from "../people/pose.ts";
import { ease, facing, flat, type Solved, type Stance, stances, STILL } from "../people/stance.ts";

/** A Mountie jumps at somebody who runs, lies there when he missed, gets up again, or kneels over whom he has caught. The place itself moves in the city, never in the movement. */
export const ACTS = {
  dives: { frames: 18, fps: 30, speed: 0 },
  sprawls: { frames: 24, fps: 7, speed: 0 },
  "gets-up": { frames: 28, fps: 21, speed: 0 },
  pins: { frames: 24, fps: 8, speed: 0 },
} as const;
export type Act = keyof typeof ACTS;
const reach = (x: number, y: number, z: number): Stance["l"] => ({
    way: [x, y, z],
    fingers: [0, 0.05, 1],
    palm: [0, -1, 0],
    pole: [Math.sign(x), -0.3, 0],
  }),
  press = (x: number, y: number, z: number): Stance["l"] => ({
    way: [x, y, z],
    fingers: [0, -0.25, 1],
    palm: [0, -1, -0.2],
    pole: [Math.sign(x), 0.1, -0.4],
  });
const SPRINGS: Stance = {
  ...STILL,
  hips: [0, -0.16, 0.06],
  low: [0, 24, 0],
  chest: [0, 36, 0],
  head: [0, 8, 0],
  l: reach(0.16, -0.1, 0.42),
  r: reach(-0.16, -0.06, 0.46),
  feet: { l: flat(0.1, 0.24), r: flat(-0.1, -0.34, 40) },
};
const KNEELS: Stance = {
  ...STILL,
  low: [0, 14, 0],
  chest: [0, 34, 0],
  head: [0, 26, 0],
  l: press(0.13, -0.42, 0.3),
  r: press(-0.13, -0.42, 0.34),
};
const CROUCH: Stance = {
  ...STILL,
  hips: [0, -0.34, -0.04],
  low: [0, 30, 0],
  chest: [0, 40, 0],
  head: [0, 12, 0],
  l: { ...STILL.l, way: [0.16, -0.4, 0.2] },
  r: { ...STILL.r, way: [-0.16, -0.4, 0.2] },
  feet: { l: flat(0.12, 0.2), r: flat(-0.12, -0.24, 34) },
};

export const diver = (body: Body) => {
  const { of, size, solve, between, show } = stances(body),
    still = solve(STILL),
    springs = solve(SPRINGS),
    kneels = solve(KNEELS, "knees"),
    crouch = solve(CROUCH),
    leg = still.hips.y;
  /** Stretched out with the chest down, `high` metres above the ground, the legs `long` of their length behind him. */
  const flatOut = (high: number, nod: number, long: number, feet: number): Solved => ({
    hips: new Vector3(0, high * size, 0),
    low: facing([0, nod, 0]),
    chest: facing([0, nod - 5, 0]),
    head: facing([0, nod - 42, 0]),
    arms: [1, -1].map((s, k) => ({
      way: new Vector3(s * 0.17, -0.05, 0.5).multiplyScalar(size),
      hold: springs.arms[k].hold.clone(),
      pole: new Vector3(s, 0.3, 0),
    })),
    feet: [1, -1].map((s) => ({
      ankle: new Vector3(s * 0.1 * size, feet * size, -leg * long),
      sole: facing([-s * 5, 150, 0]),
      pole: new Vector3(s, -0.12, 0.35),
    })),
  });
  const air = flatOut(0.62, 66, 0.86, 0.42),
    ground = flatOut(0.135, 87, 0.93, 0.085);
  /** The hips go up until no knee is in the ground. */
  const clear = (s: Solved): Pose => {
    for (let tries = 0; ; tries += 1) {
      const p = show(s),
        low = Math.min(...p.at.map(({ y }) => y));
      if (low > 0.02 || tries > 12) return p;
      s.hips.y += Math.max(0.01, 0.03 - low);
    }
  };
  const pose = (name: Act, k: number): Pose => {
    const u = k / ACTS[name].frames,
      breath = Math.sin(u * Math.PI * 2);
    if (name === "dives")
      return show(
        u < 0.2
          ? between(still, springs, ease(-0.1, 0.2, u))
          : u < 0.5
            ? between(springs, air, ease(0.15, 0.55, u))
            : between(air, ground, ease(0.45, 0.85, u)),
      );
    if (name === "gets-up" && u < 0.4) {
      return clear(between(ground, kneels, ease(0, 0.42, u)));
    }
    if (name === "gets-up")
      return show(u < 0.68 ? between(kneels, crouch, ease(0.36, 0.7, u)) : between(crouch, still, ease(0.64, 0.96, u)));
    const s = between(name === "pins" ? kneels : ground, name === "pins" ? kneels : ground, 0);
    if (name === "pins") {
      s.chest.multiply(facing([0, 2.5 * breath, 0]));
      s.head.multiply(facing([6 * breath, 0, 0]));
    } else {
      s.chest.multiply(facing([0, -1.5 * breath, 0]));
      s.head.multiply(facing([9 * breath, 4, 0]));
    }
    return show(s);
  };
  return { pose, of };
};
