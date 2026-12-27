import { Matrix4, Quaternion, Vector3 } from "three";
import frame from "../../people/bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "../../people/pose.ts";
import { ease, facing, mix, wrap } from "../../people/stance.ts";

export const ACTS = {
  "paint-stand": { frames: 24, fps: 10, speed: 0 },
  "paint-aim": { frames: 24, fps: 12, speed: 0 },
  "paint-hide": { frames: 24, fps: 10, speed: 0 },
  "paint-run": { frames: 14, fps: 20, speed: 3 },
  "paint-walk": { frames: 24, fps: 22, speed: 1.4 },
  "paint-out": { frames: 24, fps: 22, speed: 1.3 },
  "paint-laugh": { frames: 20, fps: 18, speed: 0 },
  "paint-cheer": { frames: 16, fps: 20, speed: 0 },
} as const;
type Act = keyof typeof ACTS;
export type Mount = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];
type Three = [number, number, number];
interface Hold {
  grip: Three;
  way: Three;
  up?: Three;
}
interface Look {
  hips: Three;
  low: Three;
  chest: Three;
  head: Three;
  feet: { at: Three; tip: number; out: number; knee: Three }[];
  hold?: Hold;
  hands?: { at: Three; fingers: Three; thumb: Three; elbow: Three }[];
}
const SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  RAD = Math.PI / 180,
  v = ([x, y, z]: Three) => new Vector3(x, y, z),
  FORE = 0.33;
const planted = (l: Three, r: Three, tipR = 0): Look["feet"] => [
  { at: l, tip: 0, out: 10, knee: [0.12, 0.2, 1] },
  { at: r, tip: tipR, out: 26, knee: [-0.18, 0.2, 1] },
];
const paces = (
  u: number,
  sign: number,
  { speed, frames, fps }: { speed: number; frames: number; fps: number },
  stance: number,
  lift: number,
  from: number,
): { at: Three; tip: number } => {
  const own = wrap(sign > 0 ? u : u + 0.5),
    reach = ((speed * frames) / fps) * stance,
    x = sign * 0.075;
  if (own < stance) return { at: [x, 0, from - (reach * own) / stance], tip: 0 };
  const w = (own - stance) / (1 - stance);
  return {
    at: [x, lift * Math.sin(Math.PI * w ** 0.8), mix(from - reach, from, ease(0.04, 0.96, w))],
    tip: 46 * Math.sin(Math.PI * Math.min(1, w * 1.35)) * Math.min(1, lift / 0.16) - 10 * ease(0.72, 1, w),
  };
};
const strides = (
  u: number,
  name: "paint-run" | "paint-walk" | "paint-out",
  stance: number,
  lift: number,
  from: number,
): Look["feet"] =>
  SIDES.map(([, sign]) => {
    const { at, tip } = paces(u, sign, ACTS[name], stance, lift, from);
    return { at, tip, out: 5, knee: [sign * 0.08, 0.25, 1] };
  });
const looks: Record<Act, (u: number) => Look> = {
  "paint-stand": (u) => {
    const b = Math.sin(u * Math.PI * 2);
    return {
      hips: [0, -0.03, 0],
      low: [-8, 2, 0],
      chest: [-14, 6 + b * 0.8, 0],
      head: [2, 3, 0],
      feet: planted([0.13, 0, 0.12], [-0.13, 0, -0.12]),
      hold: { grip: [-0.1, 1.1 + b * 0.004, 0.24], way: [0.42, -0.34, 0.84] },
    };
  },
  "paint-aim": (u) => {
    const b = Math.sin(u * Math.PI * 2);
    return {
      hips: [0, -0.09, 0.03],
      low: [-16, 6, 0],
      chest: [-24, 14 + b * 0.6, 0],
      head: [-3, 6, -7],
      feet: planted([0.12, 0, 0.24], [-0.15, 0, -0.24], 12),
      hold: { grip: [-0.085, 1.37 + b * 0.004, 0.27], way: [0, 0.01, 1] },
    };
  },
  "paint-hide": (u) => {
    const b = Math.sin(u * Math.PI * 2);
    return {
      hips: [0, -0.5, -0.08],
      low: [-6, 20, 0],
      chest: [-8, 34 + b, 0],
      head: [4, -2, 0],
      feet: planted([0.15, 0, 0.2], [-0.14, 0, -0.26], 48),
      hold: { grip: [-0.08, 0.8 + b * 0.004, 0.28], way: [0.3, 0.5, 0.8] },
    };
  },
  "paint-run": (u) => {
    const turn = Math.cos((u - 0.05) * Math.PI * 2);
    return {
      hips: [0, -0.06 + 0.035 * Math.cos((u - 0.16) * Math.PI * 4 + Math.PI), 0],
      low: [-6 * turn, 8, 0],
      chest: [8 * turn, 17, 0],
      head: [0, 5, 0],
      feet: strides(u, "paint-run", 0.32, 0.3, 0.27),
      hold: { grip: [-0.12 + 0.03 * turn, 1.06, 0.27], way: [0.55, 0.12 + 0.05 * turn, 0.8] },
    };
  },
  "paint-walk": (u) => {
    const turn = Math.cos(u * Math.PI * 2);
    return {
      hips: [0, -0.05 + 0.014 * Math.cos(u * Math.PI * 4 + Math.PI), 0],
      low: [-4 * turn, 5, 0],
      chest: [-10 + 4 * turn, 11, 0],
      head: [2, 3, 0],
      feet: strides(u, "paint-walk", 0.6, 0.09, 0.42),
      hold: { grip: [-0.1, 1.16, 0.27], way: [0.26, -0.18, 0.95] },
    };
  },
  "paint-out": (u) => {
    const turn = Math.cos(u * Math.PI * 2);
    return {
      hips: [0, -0.04 + 0.014 * Math.cos(u * Math.PI * 4 + Math.PI), 0],
      low: [-3 * turn, 2, 0],
      chest: [3 * turn, 2, 0],
      head: [0, 8, 0],
      feet: strides(u, "paint-out", 0.6, 0.08, 0.38),
      hands: [
        { at: [0.25, 1.86, 0.1], fingers: [0.05, 1, 0.05], thumb: [-1, 0, 0.2], elbow: [0.9, -0.2, 0.2] },
        { at: [-0.25, 1.83, 0.1], fingers: [0.1, 0.35, 0.95], thumb: [0.1, 1, -0.3], elbow: [-0.9, -0.2, 0.2] },
      ],
    };
  },
  "paint-laugh": (u) => {
    const b = Math.sin(u * Math.PI * 4);
    return {
      hips: [0, -0.04 + 0.006 * b, -0.04],
      low: [0, 10, 0],
      chest: [0, 24 + 3.5 * b, 0],
      head: [0, 4 - 5 * b, 5],
      feet: planted([0.14, 0, 0.05], [-0.13, 0, -0.03]),
      hands: [
        { at: [0.03, 1.05, 0.23], fingers: [-1, -0.1, 0.15], thumb: [0, 1, 0.1], elbow: [0.9, -0.3, -0.1] },
        { at: [-0.05, 0.97, 0.24], fingers: [1, -0.1, 0.15], thumb: [0, 1, 0.1], elbow: [-0.9, -0.3, -0.1] },
      ],
    };
  },
  "paint-cheer": (u) => {
    const b = Math.sin(u * Math.PI * 2),
      up = Math.max(0, b);
    return {
      hips: [0, -0.05 + 0.05 * up, 0],
      low: [0, 2, 0],
      chest: [6 * b, -3, 0],
      head: [0, -6, 0],
      feet: planted([0.12, 0.05 * up, 0.02], [-0.12, 0.05 * up, -0.02], 20 * up),
      hands: SIDES.map(([, sign]) => ({
        at: [sign * (0.27 + 0.05 * b * sign), 1.84 + 0.07 * up, 0.08] as Three,
        fingers: [sign * 0.15, 1, 0.1] as Three,
        thumb: [-sign, 0.1, 0] as Three,
        elbow: [sign, -0.1, 0.2] as Three,
      })),
    };
  },
};
/** The paintball players' stances on one body, with the places of the marker, the goggles and the coat in each frame. */
export const soldier = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body),
    tall = rest("pelvis").y,
    size = (arm("l")[0] + arm("l")[1]) / 0.56,
    high = tall / 0.96 / size,
    ankle = rest("foot_l").y,
    long = leg("l")[0] + leg("l")[1];
  const spot = ([x, y, z]: Three): Vector3 => new Vector3(x * size, y * size * high, z * size);
  const joint = (now: { at: Vector3[]; turn: Quaternion[] }, bone: string): Mount => {
    const p = now.at[of(bone)],
      q = now.turn[of(bone)];
    return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
  };
  const stand = (name: Act, k: number): { pose: Pose; mounts: { marker: Mount | null; head: Mount; trunk: Mount } } => {
    const look = looks[name](k / ACTS[name].frames),
      now = start();
    now.trunk(
      new Vector3(look.hips[0] * size, tall + look.hips[1] * size, look.hips[2] * size),
      facing(look.low),
      (share) => facing(look.low).slerp(facing(look.chest), share),
    );
    now.head(facing(look.head));
    SIDES.forEach(([s], q) => {
      const { at, tip, out, knee } = look.feet[q],
        base = foot(s, tip * RAD),
        yaw = facing([(s === "l" ? 1 : -1) * out, 0, 0]);
      now.step(
        s,
        new Vector3(at[0] * size, frame.sole + at[1] * size, at[2] * size).sub(base.sole.applyQuaternion(yaw)),
        yaw.multiply(base.turn),
        v(knee),
      );
    });
    let marker: Mount | null = null;
    if (look.hold) {
      const way = v(look.hold.way).normalize(),
        up = new Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize(),
        at = spot(look.hold.grip),
        q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(way), up, way)),
        fingers = way.clone().addScaledVector(up, -0.2).normalize();
      for (const [s, sign, place] of [
        ["r", -1, at.clone().addScaledVector(up, -0.05)],
        ["l", 1, at.clone().addScaledVector(way, FORE).addScaledVector(up, -0.03)],
      ] as const) {
        const { hold, wrist } = grip(
          s,
          sign,
          place,
          fingers,
          up.clone().addScaledVector(fingers, -up.dot(fingers)).normalize(),
        );
        now.hand(s, sign, hold, wrist, new Vector3(sign * 0.6, -0.8, -0.15));
      }
      marker = [at.x, at.y, at.z, q.x, q.y, q.z, q.w];
    }
    (look.hands ?? []).forEach(({ at, fingers, thumb, elbow }, q) => {
      const [s, sign] = SIDES[q],
        f = v(fingers).normalize(),
        t = v(thumb).addScaledVector(f, -v(thumb).dot(f)).normalize(),
        place = spot(at),
        { hold, wrist } = grip(s, sign, place, f, t);
      now.hand(s, sign, hold, wrist, v(elbow));
      if (name === "paint-out" && s === "r") {
        const way = new Vector3(0.15, 1, 0.1).normalize(),
          up = new Vector3(0, 0.1, -1).addScaledVector(way, -new Vector3(0, 0.1, -1).dot(way)).normalize(),
          turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(way), up, way));
        marker = [place.x, place.y + 0.05, place.z, turn.x, turn.y, turn.z, turn.w];
      }
    });
    return { pose: now.pose, mounts: { marker, head: joint(now, "head"), trunk: joint(now, "spine_05") } };
  };
  return { of, stand, pose: (name: Act, k: number): Pose => stand(name, k).pose, reach: long + ankle };
};
