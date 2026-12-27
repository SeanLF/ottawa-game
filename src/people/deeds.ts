import { Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";

export const DEEDS = {
  draw: { frames: 40, fps: 8, who: "child", once: false },
  squat: { frames: 16, fps: 4, who: "all", once: false },
  startle: { frames: 14, fps: 12.5, who: "all", once: true },
  fist: { frames: 42, fps: 16, who: "adult", once: true },
  shield: { frames: 28, fps: 12.5, who: "adult", once: true },
} as const;
export type Deed = keyof typeof DEEDS;
export const CHALK = 0.35;
const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  UP = new Vector3(0, 1, 0),
  LEFT = new Vector3(1, 0, 0),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const facing = (yaw: number, nod: number): Quaternion =>
  new Quaternion().setFromAxisAngle(UP, yaw * RAD).multiply(new Quaternion().setFromAxisAngle(LEFT, nod * RAD));
const ease = (a: number, b: number, u: number): number => {
    const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mix = (a: number, b: number, t: number): number => a + (b - a) * t;
interface Hand {
  wrist: Vector3;
  hold: Quaternion;
}
export const doer = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body),
    [thigh, shin] = leg("l"),
    reach = arm("l")[0] + arm("l")[1],
    size = reach / 0.56,
    tall = rest("pelvis").y;
  const held = (s: string, sign: number, spot: Vector3, fingers: Vector3, palm: Vector3): Hand => {
    const f = fingers.clone().normalize(),
      p = palm.clone().addScaledVector(f, -palm.dot(f)).normalize();
    return grip(s, sign, spot, f, sign > 0 ? p.cross(f) : f.clone().cross(p));
  };
  const kneel = (k: number): Pose => {
    const now = start(),
      u = (k / DEEDS.draw.frames) * Math.PI * 2,
      back = 22 * RAD,
      knee = 0.055 * size,
      hips = v(
        0.012 * Math.sin(u),
        knee + thigh * Math.cos(back) + (tall - rest("thigh_l").y),
        -thigh * Math.sin(back),
      ),
      chalk = v(
        -0.06 + 0.09 * Math.sin(u * 5) * (0.7 + 0.3 * Math.cos(u)),
        0.03,
        CHALK - 0.02 + 0.035 * Math.sin(u) + 0.02 * Math.cos(u * 5),
      );
    const planted = held("l", 1, v(0.17 * size, 0.012, 0.24), v(0.2, -0.1, 1), v(0, -1, 0)),
      draws = (at: Vector3): Hand => held("r", -1, at, v(0.25, -0.62, 0.75), v(0.3, -0.75, -0.5)),
      drawing = draws(chalk),
      far = [-0.15, 0.03].map((x) => draws(v(x, 0.03, CHALK + 0.035)).wrist);
    const trunk = (lean: number) => {
      now.trunk(hips, facing(0, lean * 0.5), (share) => facing(4 * Math.sin(u) * share, lean * (0.5 + 0.5 * share)));
    };
    let lean = 30;
    for (
      trunk(lean);
      lean < 110 &&
      (now.at[of("upperarm_l")].distanceTo(planted.wrist) > reach * 0.95 ||
        far.some((w) => now.at[of("upperarm_r")].distanceTo(w) > reach * 0.96));
      lean += 1
    )
      trunk(lean);
    now.head(facing(-4 + 5 * Math.sin(u), Math.min(78, lean * 0.55 + 26)));
    now.hand("l", 1, planted.hold, planted.wrist, v(0.6, 0.1, -0.7));
    now.hand("r", -1, drawing.hold, drawing.wrist, v(-0.7, 0.2, -0.6));
    for (const [s, sign] of SIDES)
      now.step(s, v(sign * 0.1 * size, 0.075 * size, -shin * 0.995), facing(-sign * 6, 152), v(0, -0.2, 1));
    return now.pose;
  };
  const crouch = (k: number): Pose => {
    const now = start(),
      u = (k / DEEDS.squat.frames) * Math.PI * 2,
      breath = 0.006 * Math.sin(u),
      hips = v(0, 0.06 + shin * 0.62 + breath, -0.17 * size),
      lean = 34;
    now.trunk(hips, facing(0, 6), (share) => facing(3 * Math.sin(u) * share, 6 + lean * share));
    now.head(facing(6 * Math.sin(u), 40));
    for (const [s, sign] of SIDES) {
      const { turn, sole } = foot(s, 24 * RAD),
        out = facing(sign * 14, 0),
        knot = v(sign * 0.035, hips.y + 0.2 * size, 0.33 * size + sign * 0.012),
        { hold, wrist } = held(s, sign, knot, v(-sign * 0.45, -0.35, 0.8), v(-sign * 0.8, -0.2, -0.5));
      now.step(
        s,
        v(sign * 0.12 * size, frame.sole, 0.03).sub(sole.applyQuaternion(out)),
        out.multiply(turn),
        v(sign * 0.35, 0.5, 1),
      );
      now.hand(s, sign, hold, wrist, v(sign * 0.7, -0.5, -0.3));
    }
    return now.pose;
  };
  const standing = (name: "startle" | "fist" | "shield", k: number): Pose => {
    const now = start(),
      u = k / DEEDS[name].frames,
      e =
        name === "startle"
          ? ease(0, 0.2, u) - ease(0.6, 1, u)
          : name === "fist"
            ? ease(0, 0.13, u) - ease(0.85, 1, u)
            : ease(0, 0.18, u) - ease(0.82, 1, u),
      shake = Math.sin(ease(0.08, 0.92, u) * Math.PI * 2 * 5) * e;
    const [drop, shift, yaw, bend, nod] = {
      startle: [0.07, -0.07, 0, -13, -6],
      fist: [0.015, 0.03, -6, 9, 2],
      shield: [0.1, 0, 4, 16, 2],
    }[name];
    now.trunk(
      v(name === "shield" ? 0.05 * e : 0, tall - 0.012 - drop * size * e, shift * e),
      facing(yaw * 0.35 * e, 0),
      (share) => facing(yaw * mix(0.35, 1, share) * e, (2 + (bend - 2) * e) * share),
    );
    now.head(facing(0, mix(4, nod, e) + (name === "fist" ? 2.5 * shake : 0)));
    for (const [s, sign] of SIDES) {
      const shoulder = now.at[of(`upperarm_${s}`)],
        low = held(s, sign, v(0, 0, 0), v(0, -1, 0.12), v(-sign, 0, 0)).hold,
        hang = shoulder.clone().add(v(sign * 0.16, -1, 0.06).setLength(reach * 0.97)),
        from = (x: number, y: number, z: number) => shoulder.clone().add(v(x, y, z).multiplyScalar(size));
      const goal =
        name === "startle"
          ? held(s, sign, from(sign * 0.02, 0.02, 0.33), v(-sign * 0.12, 1, 0.12), v(0, -0.12, 1))
          : name === "fist"
            ? sign < 0
              ? held(
                  s,
                  sign,
                  from(-0.05, 0.2 - 0.035 * shake, 0.26 + 0.085 * shake),
                  v(0.12, 1, -0.1 + 0.55 * shake),
                  v(1, 0, 0.25),
                )
              : held(
                  s,
                  sign,
                  now.at[of("pelvis")].clone().add(v(0.165 * size, 0.07, 0.03)),
                  v(-0.35, -0.75, 0.45),
                  v(-1, -0.1, 0),
                )
            : sign > 0
              ? held(s, sign, from(0.35, -0.33, 0.2), v(0.95, -0.15, 0), v(0, 0, -1))
              : held(s, sign, from(0.22, -0.3, 0.36), v(0.9, -0.2, 0.3), v(0, -0.3, -1));
      const hold = low.slerp(goal.hold, e),
        way = hang.lerp(goal.wrist, e).sub(shoulder);
      now.hand(
        s,
        sign,
        hold,
        shoulder
          .clone()
          .add(
            way.length() > reach * 0.985
              ? way.setLength(reach * 0.985)
              : way.length() < reach * 0.42
                ? way.setLength(reach * 0.42)
                : way,
          ),
        v(sign * (name === "fist" && sign > 0 ? 1 : 0.5), -0.6, -0.6),
      );
      const { turn, sole } = foot(s, 0),
        stride =
          { startle: sign > 0 ? 0 : -0.2, fist: sign > 0 ? 0.1 : -0.06, shield: sign > 0 ? 0.14 : -0.08 }[name] * size,
        lift = 0.05 * Math.sin(Math.PI * Math.max(0, Math.min(1, e))) * (Math.abs(stride) > 0.05 ? 1 : 0);
      now.step(
        s,
        v(sign * 0.1 * size, frame.sole + lift, sign * 0.03 + stride * e).sub(sole),
        turn,
        v(sign * 0.12, 0.25, 1),
      );
    }
    return now.pose;
  };
  const pose = (name: Deed, k: number): Pose =>
    name === "draw" ? kneel(k) : name === "squat" ? crouch(k) : standing(name, k);
  return { pose, of };
};
