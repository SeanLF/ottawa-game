import { Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";

export type Triple = [number, number, number];
export interface Arm {
  way: Triple;
  fingers: Triple;
  palm: Triple;
  pole: Triple;
}
export interface Foot {
  at: Triple;
  tip: number;
  out: number;
  pole: Triple;
}
export interface Stance {
  hips: Triple;
  low: Triple;
  chest: Triple;
  head: Triple;
  l: Arm;
  r: Arm;
  feet: { l: Foot; r: Foot };
}
export interface Solved {
  hips: Vector3;
  low: Quaternion;
  chest: Quaternion;
  head: Quaternion;
  arms: { way: Vector3; hold: Quaternion; pole: Vector3 }[];
  feet: { ankle: Vector3; sole: Quaternion; pole: Vector3 }[];
}

const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  v = ([x, y, z]: Triple) => new Vector3(x, y, z);
export const facing = ([yaw, nod, roll]: Triple): Quaternion =>
  new Quaternion()
    .setFromAxisAngle(Y, yaw * RAD)
    .multiply(new Quaternion().setFromAxisAngle(X, nod * RAD))
    .multiply(new Quaternion().setFromAxisAngle(Z, roll * RAD));
export const ease = (a: number, b: number, u: number): number => {
    const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mix = (a: number, b: number, t: number): number => a + (b - a) * t,
  wrap = (u: number): number => u - Math.floor(u);
export const flat = (x: number, z: number, tip = 0, out = 0): Foot => ({
  at: [x, 0, z],
  tip,
  out,
  pole: [x * 1.2, 0.25, 1],
});
export const STILL: Stance = {
  hips: [0, -0.012, 0],
  low: [0, 0, 0],
  chest: [0, 3, 0],
  head: [0, 4, 0],
  l: { way: [0.1, -0.54, 0.03], fingers: [0, -1, 0.12], palm: [-1, 0, 0], pole: [0.5, -0.2, -0.8] },
  r: { way: [-0.1, -0.54, 0.03], fingers: [0, -1, 0.12], palm: [1, 0, 0], pole: [-0.5, -0.2, -0.8] },
  feet: { l: flat(0.1, 0.03), r: flat(-0.1, -0.02) },
};

/** Puts a described stance on a body: hips, trunk and head turned, hands and feet to their places. */
export const stances = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body),
    [thigh, shin] = leg("l"),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    tall = rest("pelvis").y,
    drop = tall - rest("thigh_l").y;
  const solve = (s: Stance, place: "stand" | "knees" | "back" = "stand"): Solved => ({
    hips:
      place === "stand"
        ? v([s.hips[0] * size, tall + s.hips[1] * size, s.hips[2] * size])
        : place === "knees"
          ? v([0, 0.06 * size + thigh * Math.cos(58 * RAD) + drop, -thigh * Math.sin(58 * RAD)])
          : v(s.hips).multiplyScalar(size),
    low: facing(s.low),
    chest: facing(s.chest),
    head: facing(s.head),
    arms: SIDES.map(([side, sign]) => {
      const { way, fingers, palm, pole } = s[side],
        f = v(fingers).normalize(),
        p = v(palm).addScaledVector(f, -v(palm).dot(f)).normalize();
      return {
        way: v(way).multiplyScalar(size),
        hold: grip(side, sign, new Vector3(), f, sign > 0 ? p.cross(f) : f.clone().cross(p)).hold,
        pole: v(pole),
      };
    }),
    feet: SIDES.map(([side, sign]) => {
      const { at, tip, out, pole } = s.feet[side],
        turned = facing([sign * out, 0, 0]);
      if (place === "knees")
        return {
          ankle: v([sign * 0.1 * size, 0.075 * size, -shin * 0.995]),
          sole: facing([-sign * 6, 152, 0]),
          pole: v([0, -0.2, 1]),
        };
      if (place === "back")
        return {
          ankle: v([at[0] * size, 0.07 * size, s.hips[2] * size + (thigh + shin) * at[2]]),
          sole: facing([sign * 20, tip - 58, 0]),
          pole: v([sign * 0.04, 1, 0.1]),
        };
      const { turn, sole } = foot(side, tip * RAD);
      return {
        ankle: v([at[0] * size, frame.sole + at[1], at[2] * size]).sub(sole.applyQuaternion(turned)),
        sole: turned.multiply(turn),
        pole: v(pole),
      };
    }),
  });
  const between = (a: Solved, b: Solved, t: number): Solved => ({
    hips: a.hips.clone().lerp(b.hips, t),
    low: a.low.clone().slerp(b.low, t),
    chest: a.chest.clone().slerp(b.chest, t),
    head: a.head.clone().slerp(b.head, t),
    arms: a.arms.map((one, k) => ({
      way: one.way.clone().lerp(b.arms[k].way, t),
      hold: one.hold.clone().slerp(b.arms[k].hold, t),
      pole: one.pole.clone().lerp(b.arms[k].pole, t),
    })),
    feet: a.feet.map((one, k) => ({
      ankle: one.ankle.clone().lerp(b.feet[k].ankle, t),
      sole: one.sole.clone().slerp(b.feet[k].sole, t),
      pole: one.pole.clone().lerp(b.feet[k].pole, t),
    })),
  });
  const show = (s: Solved): Pose => {
    const now = start();
    now.trunk(s.hips, s.low, (share) => s.low.clone().slerp(s.chest, share));
    now.head(s.head);
    SIDES.forEach(([side, sign], k) => {
      const { way, hold, pole } = s.arms[k],
        shoulder = now.at[of(`upperarm_${side}`)],
        long = way.length(),
        goal = way.clone().setLength(Math.max(reach * 0.42, Math.min(reach * 0.985, long))),
        wrist = shoulder.clone().add(goal);
      wrist.y = Math.max(0.05, wrist.y);
      now.hand(side, sign, hold, wrist, pole);
      now.step(side, s.feet[k].ankle, s.feet[k].sole, s.feet[k].pole);
    });
    return now.pose;
  };
  return { of, size, solve, between, show };
};
