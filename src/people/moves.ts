import { MathUtils } from "three";
import { Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";

export const MOVES = {
  skate: { frames: 36, fps: 20, speed: 4 },
  "skate-calm": { frames: 36, fps: 20, speed: 3 },
  jog: { frames: 14, fps: 20, speed: 2.9 },
} as const;
export type Move = keyof typeof MOVES;
const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const about = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, degrees * RAD),
  wrap = (u: number) => u - Math.floor(u);
export const STANCE = 0.32;
const OFF = 0.25;
interface Step {
  at: Vector3;
  out: number;
  tip: number;
}
const skating = (u: number, sign: number): Step => {
  if (u >= 0.5) return { at: v(sign * 0.075, 0, MathUtils.lerp(0.05, 0.0, (u - 0.5) * 2)), out: 4, tip: 0 };
  const push = MathUtils.smoothstep(u, 0, OFF),
    back = MathUtils.smoothstep(u, OFF, 0.5),
    lift = Math.sin(Math.PI * Math.max(0, (u - OFF * 0.85) / (0.5 - OFF * 0.85)));
  return {
    at: v(
      sign * MathUtils.lerp(MathUtils.lerp(0.075, 0.37, push), 0.075, back),
      Math.max(0, lift) * 0.085,
      MathUtils.lerp(MathUtils.lerp(0, -0.3, push), 0.05, back),
    ),
    out: MathUtils.lerp(MathUtils.lerp(4, 34, MathUtils.smoothstep(u, 0, 0.12)), 4, back),
    tip: 24 * Math.max(0, lift),
  };
};
const jogging = (u: number, sign: number): Step => {
  const { frames, fps, speed } = MOVES.jog,
    reach = ((speed * frames) / fps) * STANCE,
    from = 0.27;
  if (u < STANCE) return { at: v(sign * 0.055, 0, from - (reach * u) / STANCE), out: 4, tip: 0 };
  const w = (u - STANCE) / (1 - STANCE),
    behind = from - reach;
  return {
    at: v(
      sign * 0.055,
      0.3 * Math.sin(Math.PI * w ** 0.8) * (1 - 0.35 * w),
      MathUtils.lerp(behind, from, MathUtils.smoothstep(w, 0.06, 0.94)) -
        0.1 * Math.sin(Math.PI * Math.min(1, w * 1.9)) * (w < 0.53 ? 1 : 0),
    ),
    out: 4,
    tip: 62 * Math.sin(Math.PI * Math.min(1, w * 1.35)) - 12 * MathUtils.smoothstep(w, 0.72, 1),
  };
};
export const mover = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body),
    long = leg("l")[0] + leg("l")[1],
    size = long / 0.86,
    ankle = rest("foot_l").y;
  const pose = (name: Move, k: number): Pose => {
    const now = start(),
      u = wrap(k / MOVES[name].frames),
      jog = name === "jog",
      calm = name === "skate-calm",
      sway = Math.sin(u * Math.PI * 2),
      side = jog ? 0 : -sway,
      bob = jog ? 0.035 * Math.cos((u - STANCE / 2) * Math.PI * 4 + Math.PI) : 0.02 * Math.cos(u * Math.PI * 4),
      lean = jog ? 9 : calm ? 19 : 23;
    const hips = v(side * 0.06, ankle + long * (jog ? 0.945 : calm ? 0.94 : 0.92) + bob, jog ? 0 : -0.09),
      twist = jog ? 9 * Math.cos((u - 0.05) * Math.PI * 2) : 7 * sway;
    now.trunk(
      hips,
      about(Y, -twist * 0.5)
        .multiply(about(X, lean * 0.6))
        .multiply(about(Z, -side * 3)),
      (share) =>
        about(Y, MathUtils.lerp(-twist * 0.5, twist, share))
          .multiply(about(X, lean * (0.6 + 0.55 * share)))
          .multiply(about(Z, -side * 5 * share)),
    );
    now.head(about(X, jog ? 3 : 7));
    const chest = now.turn[of("spine_05")],
      span = arm("l")[0] + arm("l")[1];
    for (const [s, sign] of SIDES) {
      const own = wrap(sign > 0 ? u : u + 0.5),
        { at, out, tip } = (jog ? jogging : skating)(own, sign),
        base = foot(s, tip * RAD),
        turn = about(Y, sign * out).multiply(base.turn),
        sole = base.sole.applyQuaternion(about(Y, sign * out)),
        shoulder = now.at[of(`upperarm_${s}`)];
      now.step(
        s,
        at
          .clone()
          .multiply(v(1, 1, jog ? 1 : size))
          .add(v(0, frame.sole, 0))
          .sub(sole),
        turn,
        v(sign * (jog ? 0.05 : 0.22), 0.25, 1),
      );
      const swing = jog ? -Math.cos((own - 0.08) * Math.PI * 2) * -1 : Math.sin(own * Math.PI * 2),
        ahead = (1 + swing) / 2;
      if (calm) {
        const knot = hips.clone().add(v(sign * 0.045, 0.1 + 0.02 * sign, -0.19).applyQuaternion(chest)),
          along = v(-sign, -0.25, -0.1).applyQuaternion(chest).normalize();
        now.hand(
          s,
          sign,
          grip(s, sign, knot, along, v(0, 0.25, 0.97).applyQuaternion(chest)).hold,
          knot,
          v(sign, -0.1, -0.8),
        );
        continue;
      }
      const way = jog
          ? v(
              sign * MathUtils.lerp(0.2, -0.22, ahead),
              MathUtils.lerp(-0.5, -0.28, ahead),
              MathUtils.lerp(-0.42, 0.62, ahead),
            ).setLength(span * 0.66)
          : v(sign * MathUtils.lerp(0.34, -0.06, ahead), -0.72, MathUtils.lerp(-0.55, 0.62, ahead)).setLength(
              span * MathUtils.lerp(0.97, 0.86, ahead),
            ),
        wrist = shoulder.clone().add(way),
        elbowOut = v(sign * 0.5, -0.5, -0.7),
        fore = jog ? v(-sign * 0.25, MathUtils.lerp(-0.35, 0.45, ahead), 0.8) : way.clone().normalize();
      now.hand(
        s,
        sign,
        grip(s, sign, wrist, fore.normalize(), jog ? v(0, 0.85, -0.4) : v(0, MathUtils.lerp(0.7, 0.5, ahead), 0.8))
          .hold,
        wrist,
        elbowOut,
      );
    }
    return now.pose;
  };
  return { pose, of };
};
