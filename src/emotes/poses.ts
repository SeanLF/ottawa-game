import { CubicInterpolant, Quaternion, Vector3 } from "three";
import frame from "../people/bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "../people/pose.ts";
import { acts } from "./answer.ts";

/** Moves drawn in code: x is left, y up, z ahead, in metres for an arm of 0.56 m. `own` is the same for his own eyes, further ahead and lower. */
export const MADE = { wave: 14, thumb: 57, sorry: 69, cartwheel: 53, finger: 72, fingers: 78 } as const;
export type Made = keyof typeof MADE;
/** For the people in the street, from standing and back to it. */
export const REPLIES = {
  greets: { ...acts.greets, speed: 0 },
  refuses: { ...acts.refuses, speed: 0 },
  shocked: { ...acts.shocked, speed: 0 },
};
export type Reply = keyof typeof REPLIES;
const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  UP = new Vector3(0, 1, 0),
  LEFT = new Vector3(1, 0, 0),
  v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const about = (axis: Vector3, a: number): Quaternion => new Quaternion().setFromAxisAngle(axis, a),
  facing = (yaw: number, nod: number): Quaternion => about(UP, yaw * RAD).multiply(about(LEFT, nod * RAD));
const ease = (a: number, b: number, u: number): number => {
    const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  bump = (a: number, b: number, u: number): number =>
    Math.sin(Math.PI * Math.max(0, Math.min(1, (u - a) / (b - a)))) ** 2;
interface Hand {
  /** From the shoulder. */ at: Vector3;
  fingers: Vector3;
  palm: Vector3;
  elbow: Vector3;
}
interface Stance {
  bend?: number;
  nod?: number;
  yaw?: number;
  l?: Hand;
  r?: Hand;
}
/** A cartwheel, over its time from 0 to 1. His hips go this way ahead and this high, his chest and his hips turn over by these degrees, his side turns to where he goes; each foot and hand stands at a place on the ground from one moment to another. */
const WHEEL = {
  at: [0, 0.2, 0.38, 0.54, 0.7, 0.84, 1],
  ahead: [0, 0.3, 0.84, 1.35, 1.84, 2.2, 2.38],
  high: [0.99, 0.87, 0.96, 1.2, 1.02, 0.92, 0.99],
  chest: [0, 48, 128, 180, 216, 300, 360],
  hips: [0, 8, 62, 180, 268, 335, 360],
  turns: [0.1, 0.36],
  back: [0.8, 1],
  arms: 14,
  spread: 34,
  stands: {
    foot_r: [
      [-9, 0.26, -0.1, 0],
      [0.74, 9, -0.06, 2.14],
    ],
    foot_l: [
      [-9, 0.04, 0.1, 0],
      [0.18, 0.41, 0.04, 0.62],
      [0.88, 9, 0.12, 2.6],
    ],
    hand_l: [[0.38, 0.6, 0, 1.16]],
    hand_r: [[0.46, 0.7, 0, 1.56]],
  } as Record<string, [from: number, to: number, x: number, z: number][]>,
} as const;
const curve = (values: readonly number[]): ((u: number) => number) => {
  const line = new CubicInterpolant(new Float32Array(WHEEL.at), new Float32Array(values), 1);
  return (u) => line.evaluate(u)[0];
};

export const poser = (body: Body) => {
  const { of, rest, arm, leg, foot, start, grip } = rig(body),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    tall = rest("pelvis").y;
  const hung = (sign: number): Hand => ({
    at: v(sign * 0.12, -0.53, 0.04),
    fingers: v(0, -1, 0.12),
    palm: v(-sign, 0, 0),
    elbow: v(sign * 0.5, -0.6, -0.6),
  });
  const stood = ({ bend = 0, nod = 0, yaw = 0, ...hands }: Stance, much = 1): Pose => {
    const now = start();
    now.trunk(v(0, tall - 0.012, -0.05 * Math.sin(bend * RAD) * much), facing(0, 0), (share) =>
      facing(0, (2 + bend * much) * share),
    );
    now.head(facing(yaw * much, 4 + (nod + bend * 0.7) * much));
    for (const [s, sign] of SIDES) {
      const goal = hands[s],
        low = hung(sign),
        shoulder = now.at[of(`upperarm_${s}`)],
        to = goal ?? low,
        k = goal ? much : 0,
        f = low.fingers.clone().lerp(to.fingers, k).normalize(),
        p = low.palm.clone().lerp(to.palm, k);
      const palm = p.addScaledVector(f, -p.dot(f)).normalize(),
        { hold } = grip(s, sign, v(0, 0, 0), f, sign > 0 ? palm.clone().cross(f) : f.clone().cross(palm)),
        way = low.at.clone().lerp(to.at, k).multiplyScalar(size);
      now.hand(
        s,
        sign,
        hold,
        shoulder.clone().add(way.clampLength(reach * 0.3, reach * 0.985)),
        low.elbow.clone().lerp(to.elbow, k),
      );
      const { turn, sole } = foot(s, 0);
      now.step(s, v(sign * 0.1 * size, frame.sole, sign * 0.03).sub(sole), turn, v(sign * 0.12, 0.25, 1));
    }
    return now.pose;
  };
  const waving = (beat: number, own: boolean): Hand => {
    const a = 24 * RAD * Math.sin(beat * Math.PI * 2);
    return {
      at: own
        ? v(0.02 - 0.1 * Math.sin(a), 0.2, 0.4)
        : v(-0.15 - 0.2 * Math.sin(a), 0.36 - 0.05 * Math.abs(Math.sin(a)), 0.14),
      fingers: v(-Math.sin(a) - 0.05, Math.cos(a), 0.04),
      palm: v(0.12, 0, 1),
      elbow: v(-1, -0.7, 0),
    };
  };
  const finger = (sign: number, wide: number, u: number, own: boolean): Hand => {
    const lift = 0.05 * (bump(0.1, 0.3, u) + bump(0.32, 0.52, u));
    return {
      at: own ? v(sign * (wide - 0.05), 0.12 + lift, 0.4) : v(sign * (wide + 0.1), 0.15 + lift, 0.34),
      fingers: v(-sign * 0.06, 1, 0.1),
      palm: v(-sign * 0.12, 0.05, -1),
      elbow: v(sign * 0.7, -1, -0.1),
    };
  };
  const stance = (name: Exclude<Made, "cartwheel">, u: number, own: boolean): Stance => {
    switch (name) {
      case "wave":
        return { r: waving(u, own) };
      case "thumb": {
        const lift = 0.035 * bump(0.12, 0.4, u);
        return {
          r: {
            at: own ? v(0.04, 0.02 + lift, 0.42) : v(0.02, -0.08 + lift, 0.4),
            fingers: v(0.35, 0.05, 1),
            palm: v(1, 0, -0.35),
            elbow: v(-0.6, -1, -0.3),
          },
        };
      }
      case "sorry": {
        const e = ease(0.1, 0.35, u) - ease(0.7, 1, u);
        return {
          bend: 13 * e,
          nod: 11 * e,
          r: { at: v(0.21, -0.17, 0.17), fingers: v(1, 0.34, 0.02), palm: v(0, 0, -1), elbow: v(-1, -0.6, 0.1) },
        };
      }
      case "finger":
        return { r: finger(-1, 0.02, u, own) };
      case "fingers":
        return { l: finger(1, 0.09, u, own), r: finger(-1, 0.09, u, own) };
    }
  };
  const wheel = (() => {
    const [thigh, shin] = leg("l"),
      all: Pose[] = [],
      way: number[] = [],
      [ahead, high, chest, hips] = [WHEEL.ahead, WHEEL.high, WHEEL.chest, WHEEL.hips].map(curve),
      scale = tall / 0.92;
    for (let k = 0; k < MADE.cartwheel; k += 1) {
      const u = k / (MADE.cartwheel - 1),
        aside = about(UP, (-Math.PI / 2) * (ease(...WHEEL.turns, u) - ease(...WHEEL.back, u))),
        turned = (share: number): Quaternion =>
          about(LEFT, (hips(u) + (chest(u) - hips(u)) * share) * RAD).multiply(aside);
      const up = ease(0, 0.24, u) - ease(0.8, 1, u),
        wide = ease(0.1, 0.4, u) - ease(0.7, 0.95, u),
        now = start(),
        { at } = now,
        top = turned(1),
        low = turned(0),
        z = ahead(u);
      now.trunk(v(0, (high(u) - 0.075) * scale, z), low, turned);
      now.head(top.clone().multiply(facing(0, -14 * wide)));
      /** How much this one stands on the ground, and where. */
      const stands = (name: string): { much: number; to: Vector3 } => {
        const all = WHEEL.stands[name].map(([from, to, x, z]) => ({
          much: ease(from - 0.08, from, u) - ease(to, to + 0.08, u),
          to: v(x, 0, z),
        }));
        return all.reduce((a, b) => (b.much > a.much ? b : a));
      };
      for (const [s, sign] of SIDES) {
        const a = WHEEL.arms * RAD,
          way2 = v(sign * 0.2, -1, 0.05)
            .normalize()
            .lerp(v(sign * 0.6, 0, 0.8), Math.sin(Math.PI * up))
            .lerp(v(sign * Math.sin(a), Math.cos(a), 0.02), up ** 2)
            .normalize(),
          f = way2
            .clone()
            .lerp(v(sign * 0.75, 0.65, 0), 0.3 * wide)
            .normalize(),
          palm = v(-sign, 0, 0).lerp(v(0, 0, 1), up),
          held = stands(`hand_${s}`);
        palm.addScaledVector(f, -palm.dot(f)).normalize();
        const holds = (f: Vector3, p: Vector3): Quaternion =>
            grip(s, sign, v(0, 0, 0), f, sign > 0 ? p.clone().cross(f) : f.clone().cross(p)).hold,
          free = at[of(`upperarm_${s}`)].clone().addScaledVector(way2.applyQuaternion(top), reach * 0.96);
        now.hand(
          s,
          sign,
          top
            .clone()
            .multiply(holds(f, palm))
            .slerp(holds(v(1, 0, 0.1).normalize(), v(0, -1, 0)), held.much),
          free.lerp(held.to.setY(0.05), held.much),
          v(sign, 0, -0.5).applyQuaternion(top),
        );
        const spread = (4 + (WHEEL.spread - 4) * wide) * RAD,
          foothold = stands(`foot_${s}`),
          goes = rest(`thigh_${s}`)
            .clone()
            .sub(rest("pelvis"))
            .addScaledVector(v(sign * Math.sin(spread), -Math.cos(spread), 0.02), (thigh + shin) * 0.97)
            .applyQuaternion(low)
            .add(at[of("pelvis")]);
        now.step(
          s,
          goes.lerp(foothold.to.setY(rest(`foot_${s}`).y), foothold.much),
          low
            .clone()
            .multiply(about(v(0, 0, 1), sign * spread * 0.8))
            .multiply(about(LEFT, 45 * RAD * wide))
            .multiply(foot(s, 0).turn)
            .slerp(aside.clone().multiply(foot(s, 0).turn), foothold.much),
          v(sign * 0.25, 0.1, 1).applyQuaternion(low),
        );
      }
      way.push(z);
      at.forEach((p) => {
        p.z -= z;
      });
      all.push(now.pose);
    }
    return { all, way };
  })();
  const pose = (name: Made, k: number, own = false): Pose =>
    name === "cartwheel" ? wheel.all[k] : stood(stance(name, k / MADE[name], own));
  const reply = (name: Reply, k: number): Pose => {
    const u = k / (REPLIES[name].frames - 1),
      e = ease(0, 0.16, u) - ease(0.84, 1, u),
      t = k / REPLIES[name].fps;
    if (name === "greets") return stood({ nod: 5 * bump(0.1, 0.4, u), r: waving(t * 2, false) }, e);
    if (name === "refuses")
      return stood(
        {
          yaw: 24 * Math.sin(t * Math.PI * 2 * 1.3) * bump(0.05, 0.95, u) ** 0.5,
          nod: 6,
          l: { at: v(-0.02, -0.44, 0.05), fingers: v(-0.6, -0.5, 0.5), palm: v(-1, 0, -0.4), elbow: v(1, -0.2, -0.5) },
          r: { at: v(0.02, -0.44, 0.05), fingers: v(0.6, -0.5, 0.5), palm: v(1, 0, -0.4), elbow: v(-1, -0.2, -0.5) },
        },
        e,
      );
    return stood(
      {
        bend: -8,
        nod: -5,
        yaw: 0,
        r: { at: v(0.19, 0.03, 0.2), fingers: v(0.75, 0.75, -0.1), palm: v(0.1, 0, -1), elbow: v(-1, -0.8, 0.1) },
      },
      e,
    );
  };
  return { pose, reply, way: wheel.way };
};
