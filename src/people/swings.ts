import { Matrix4, Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { mover } from "./moves.ts";
import { type Body, type Pose, rig } from "./pose.ts";
import table from "./swings.json" with { type: "json" };

type Three = number[];
interface Arm {
  upper: Vector3;
  fore: Vector3;
  fingers: Vector3;
}
interface Leg {
  ankle: Vector3;
  knee: Vector3;
  foot: Vector3;
}
export interface Parts {
  root: Vector3;
  hips: number;
  low: Quaternion;
  chest: Quaternion;
  head: Quaternion;
  arms: Record<"l" | "r", Arm>;
  legs: Record<"l" | "r", Leg>;
  axis: Vector3;
  face: Vector3;
}
type Held = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];
export const ACTS = {
  raise: { frames: 10, fps: 20, speed: 0 },
  ready: { frames: 20, fps: 14, speed: 0 },
  "step-l": { frames: 12, fps: 22, speed: 2.2 },
  "step-r": { frames: 12, fps: 22, speed: 2.2 },
  forehand: { frames: 36, fps: 100 / 3, speed: 0 },
  backhand: { frames: 33, fps: 100 / 3, speed: 0 },
} as const;
type Swing = "forehand" | "backhand";
export type Act = keyof typeof ACTS;
const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  about = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, degrees * RAD);
const TILT = 11,
  IN = 5,
  OUT = 12,
  LEG = 0.95,
  HEAD = 0.52;
const smooth = (t: number) => {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  },
  vec = (a: Three) => v(a[0], a[1], a[2]);
const turned = (rows: Three[]) =>
  new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(vec(rows[0]), vec(rows[1]), vec(rows[2])));
const recorded = (name: Swing, k: number): Parts => {
  const t = table[name],
    q = Math.max(0, Math.min(t.frames - 1, k)),
    arm = (s: "l" | "r"): Arm => ({
      upper: vec(t[s].upper[q]),
      fore: vec(t[s].fore[q]),
      fingers: vec(t[s].fingers[q]),
    });
  const leg = (s: "l" | "r"): Leg => {
    const a = vec(t[s].ankle[q]),
      f = vec(t[s].foot[q]);
    a.y -= t[s].rest[0];
    f.y -= t[s].rest[1];
    return { ankle: a.multiplyScalar(LEG / t.leg), knee: vec(t[s].knee[q]), foot: f.normalize() };
  };
  return {
    root: vec(t.root[q]),
    hips: ((t.hips[q] - (t.l.rest[0] + t.r.rest[0]) / 2) * LEG) / t.leg,
    low: turned(t.pelvis[q]).multiply(about(X, -TILT)),
    chest: turned(t.chest[q]),
    head: turned(t.head[q]),
    arms: { l: arm("l"), r: arm("r") },
    legs: { l: leg("l"), r: leg("r") },
    axis: vec(t.racket.axis[q]),
    face: vec(t.racket.face[q]),
  };
};
const waiting = (u: number, slide = 0): Parts => {
  const wave = Math.sin(u * Math.PI * 2),
    bob = slide ? 0.012 * Math.cos(u * Math.PI * 4) : 0.014 * wave;
  const legs = Object.fromEntries(
    SIDES.map(([s, sign]) => {
      const own = slide ? (u + (sign === slide ? 0 : 0.42)) % 1 : 0,
        far = (ACTS["step-l"].speed * ACTS["step-l"].frames) / ACTS["step-l"].fps,
        air = 0.36,
        up = slide && own < air ? Math.sin((Math.PI * own) / air) : 0,
        along = slide
          ? (own < air ? -0.5 + smooth(own / air) : 0.5 - (own - air) / (1 - air)) * far * (1 - air) * slide
          : 0;
      return [
        s,
        {
          ankle: v(sign * 0.25 + along, 0.055 * up, 0.02 - 0.05 * sign * (slide ? 0 : 1)),
          knee: v(sign * 0.28, 0.1, 1).normalize(),
          foot: v(sign * 0.3, -0.05 - 0.2 * up, 1).normalize(),
        },
      ];
    }),
  ) as Record<"l" | "r", Leg>;
  const lean = about(X, 27),
    axis = v(0.5, 0.52, 0.62).normalize(),
    face = v(-0.75, 0.62, 0.1);
  return {
    root: v(0, 0, 0),
    hips: 0.815 + bob,
    low: about(X, 9),
    chest: lean,
    head: about(X, 4),
    axis,
    face: face.addScaledVector(axis, -face.dot(axis)).normalize(),
    legs,
    arms: {
      r: {
        upper: v(-0.18, -0.93, 0.28).normalize(),
        fore: v(0.34, 0.02 + 0.05 * wave, 0.94).normalize(),
        fingers: v(0.5, 0.1, 0.85).normalize(),
      },
      l: {
        upper: v(0.12, -0.78, 0.6).normalize(),
        fore: v(-0.42, 0.22 + 0.05 * wave, 0.88).normalize(),
        fingers: v(-0.7, 0.35, 0.6).normalize(),
      },
    },
  };
};
const resting = (): Parts => {
  const legs = Object.fromEntries(
      SIDES.map(([s, sign]) => [
        s,
        {
          ankle: v(sign * 0.13, 0, sign * 0.04),
          knee: v(sign * 0.12, 0.1, 1).normalize(),
          foot: v(sign * 0.22, 0, 1).normalize(),
        },
      ]),
    ) as Record<"l" | "r", Leg>,
    axis = v(0.12, -0.8, 0.58).normalize(),
    face = v(1, 0.1, 0);
  return {
    root: v(0, 0, 0),
    hips: 0.93,
    low: about(X, 1),
    chest: about(X, 4),
    head: about(X, 2),
    axis,
    face: face.addScaledVector(axis, -face.dot(axis)).normalize(),
    legs,
    arms: {
      r: {
        upper: v(-0.2, -0.97, -0.04).normalize(),
        fore: v(0.02, -0.93, 0.36).normalize(),
        fingers: v(0.1, -0.86, 0.5).normalize(),
      },
      l: {
        upper: v(0.2, -0.97, -0.06).normalize(),
        fore: v(-0.04, -0.96, 0.27).normalize(),
        fingers: v(-0.1, -0.95, 0.3).normalize(),
      },
    },
  };
};
const mix = (a: Parts, b: Parts, t: number): Parts => {
  const p = (x: Vector3, y: Vector3) => x.clone().lerp(y, t),
    n = (x: Vector3, y: Vector3) => p(x, y).normalize(),
    q = (x: Quaternion, y: Quaternion) => x.clone().slerp(y, t),
    arm = (x: Arm, y: Arm): Arm => ({
      upper: n(x.upper, y.upper),
      fore: n(x.fore, y.fore),
      fingers: n(x.fingers, y.fingers),
    }),
    leg = (x: Leg, y: Leg): Leg => ({ ankle: p(x.ankle, y.ankle), knee: n(x.knee, y.knee), foot: n(x.foot, y.foot) }),
    axis = n(a.axis, b.axis),
    face = p(a.face, b.face);
  return {
    root: b.root.clone(),
    hips: a.hips + (b.hips - a.hips) * t,
    low: q(a.low, b.low),
    chest: q(a.chest, b.chest),
    head: q(a.head, b.head),
    arms: { l: arm(a.arms.l, b.arms.l), r: arm(a.arms.r, b.arms.r) },
    legs: { l: leg(a.legs.l, b.legs.l), r: leg(a.legs.r, b.legs.r) },
    axis,
    face: face.addScaledVector(axis, -face.dot(axis)).normalize(),
  };
};
/** One frame of an act. A swing comes out of the ready stance and goes back into it. */
export const parts = (act: Act, k: number): Parts => {
  if (act === "raise") return mix(resting(), waiting(0), smooth(k / (ACTS.raise.frames - 1)));
  if (act !== "forehand" && act !== "backhand")
    return waiting(k / ACTS[act].frames, act === "step-l" ? 1 : act === "step-r" ? -1 : 0);
  const { frames } = ACTS[act],
    from = recorded(act, k),
    still = waiting(0),
    into = smooth(k / IN),
    out = smooth((frames - 1 - k) / OUT);
  return mix(still, from, Math.min(into, out));
};
export const player = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body),
    long = leg("l")[0] + leg("l")[1],
    size = long / LEG,
    ankle = rest("foot_l").y,
    hipless = rest("pelvis").y - rest("thigh_l").y,
    stride = mover(body);
  const racket = (now: { at: Vector3[]; turn: Quaternion[] }, hold: Quaternion, axis: Vector3, face: Vector3): Held => {
    const spare = grip("r", -1, v(0, 0, 0), v(0, -1, 0), v(0, 0, 1)),
      reach = spare.wrist.clone().negate().applyQuaternion(spare.hold.clone().invert()),
      palm = now.at[of("hand_r")].clone().add(reach.applyQuaternion(hold)).addScaledVector(axis, -0.075),
      q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(axis.clone().cross(face), axis, face));
    return [palm.x, palm.y, palm.z, q.x, q.y, q.z, q.w];
  };
  const pose = (act: Act, k: number): { pose: Pose; racket: Held } => {
    const now = start(),
      p = parts(act, k);
    now.trunk(v(0, hipless + ankle + Math.min(p.hips * size, long * 0.985), 0), p.low, (share) =>
      p.low.clone().slerp(p.chest, share),
    );
    now.head(p.head);
    let hold = new Quaternion();
    for (const [s, sign] of SIDES) {
      const { upper, fore, fingers } = p.arms[s],
        [up, down] = arm(s),
        shoulder = now.at[of(`upperarm_${s}`)].clone(),
        wrist = shoulder.clone().addScaledVector(upper, up).addScaledVector(fore, down),
        both = s === "r" || (act === "backhand" && k > 2 && k < ACTS.backhand.frames - 9),
        side = both ? p.axis.clone() : v(0, 1, 0.15),
        own = grip(s, sign, wrist, fingers, side.addScaledVector(fingers, -side.dot(fingers)).normalize());
      now.hand(s, sign, own.hold, wrist, upper);
      if (s === "r") hold = own.hold;
      const { ankle: at, knee, foot: toe } = p.legs[s],
        tip = -Math.asin(Math.max(-0.95, Math.min(0.95, toe.y))),
        base = foot(s, tip),
        yaw = new Quaternion().setFromAxisAngle(Y, Math.atan2(toe.x, toe.z));
      now.step(
        s,
        v(at.x * size, Math.max(ankle + at.y * size, frame.sole - base.sole.y), at.z * size),
        yaw.multiply(base.turn),
        knee,
      );
    }
    return { pose: now.pose, racket: racket(now, hold, p.axis, p.face) };
  };
  const running = (k: number): Held => {
    const { at, turn } = stride.pose("jog", k),
      hold = turn[of("hand_r")],
      fingers = rest("middle_01_r").clone().sub(rest("hand_r")).applyQuaternion(hold).normalize(),
      side = rest("index_01_r").clone().sub(rest("pinky_01_r")).applyQuaternion(hold),
      axis = side.addScaledVector(fingers, -side.dot(fingers)).normalize().addScaledVector(fingers, 0.55).normalize();
    return racket({ at, turn }, hold, axis, fingers.clone().cross(axis).normalize());
  };
  const contact = (act: Swing): { frame: number; at: Vector3 } => {
    const { hit } = table[act],
      [x, y, z, ...q] = pose(act, hit).racket;
    return {
      frame: hit,
      at: v(0, HEAD, 0)
        .applyQuaternion(new Quaternion(...q))
        .add(v(x, y, z)),
    };
  };
  const path = (act: Swing): [number, number][] =>
    Array.from({ length: ACTS[act].frames }, (_, k) => {
      const { root } = parts(act, k);
      return [root.x * size, root.z * size];
    });
  return { pose, running, contact, path };
};
