import { Quaternion, Vector3 } from "three";
import frame from "../people/bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "../people/pose.ts";

export const FRAMES = 24,
  FPS = 18,
  SPEED = 2.6,
  PUSH = 0.38;
const RAD = Math.PI / 180,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const about = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, degrees * RAD),
  wrap = (u: number) => u - Math.floor(u),
  smooth = (k: number) => {
    const t = Math.max(0, Math.min(1, k));
    return t * t * (3 - 2 * t);
  },
  POLE = 1.28,
  OUT = 0.06;
interface Ski {
  at: Vector3;
  heel: number;
  nose: number;
}
/** One ski by the ball of the foot: it glides from before to under him, kicks back with the heel up and swings ahead just above the track. */
const skiAt = (u: number, sign: number): Ski => {
  if (u < 0.5) return { at: v(sign * 0.1, 0, 0.44 - 0.32 * (u / 0.5) ** 1.3), heel: 0, nose: 0 };
  if (u < 0.68) {
    const k = smooth((u - 0.5) / 0.18);
    return { at: v(sign * 0.1, 0, 0.12 - 0.46 * k), heel: 44 * k, nose: 0 };
  }
  const k = (u - 0.68) / 0.32;
  return {
    at: v(sign * 0.1, 0.07 * Math.sin(Math.PI * k) * (1 - 0.4 * k), -0.34 + 0.78 * smooth(k)),
    heel: 44 * (1 - smooth(k * 1.5)),
    nose: 0.09 * Math.sin(Math.PI * k),
  };
};
/** The hand plants its pole well ahead and pushes until it is behind the hip; the tip stands still on the snow meanwhile. */
const handAt = (u: number, sign: number): { at: Vector3; lift: number } => {
  if (u < PUSH) {
    const k = u / PUSH,
      e = 0.25 * smooth(k) + 0.75 * k;
    return { at: v(sign * 0.27, 1.17 - 0.4 * Math.sin(Math.PI * 0.6 * k), 0.44 - 0.88 * e), lift: 0 };
  }
  const k = (u - PUSH) / (1 - PUSH),
    e = smooth(k);
  return {
    at: v(sign * 0.27, 0.79 + 0.38 * e + 0.04 * Math.sin(Math.PI * k), -0.44 + 0.88 * e),
    lift: 0.09 * Math.sin(Math.PI * k),
  };
};
export type Held = [
  side: number,
  up: number,
  ahead: number,
  nose: number,
  gripSide: number,
  gripUp: number,
  gripAhead: number,
  tipSide: number,
  tipUp: number,
  tipAhead: number,
];
export const skier = (body: Body) => {
  const { of, rest, leg, arm, foot, start, grip } = rig(body),
    long = leg("l")[0] + leg("l")[1],
    size = long / 0.86,
    ankle = rest("foot_l").y,
    tall = POLE * size;
  const frameAt = (k: number): { pose: Pose; held: [Held, Held] } => {
    const now = start(),
      u = wrap(k / FRAMES),
      low = 0.5 - 0.5 * Math.cos(4 * Math.PI * (u - 0.02)),
      twist = 9 * Math.sin(2 * Math.PI * (u + 0.15)),
      hips = v(0.03 * Math.cos(2 * Math.PI * (u - 0.25)), ankle + long * (0.945 - 0.05 * low), -0.05);
    now.trunk(hips, about(Y, -twist * 0.5).multiply(about(X, 14)), (share) =>
      about(Y, twist * (share * 1.5 - 0.5)).multiply(about(X, 14 + (10 + 4 * low) * share)),
    );
    now.head(about(X, 6));
    const held = SIDES.map(([s, sign]): Held => {
      const own = wrap(u + (sign > 0 ? 0 : 0.5)),
        ski = skiAt(own, sign),
        { at, lift } = handAt(wrap(own + 0.5), sign),
        { turn, sole } = foot(s, ski.heel * RAD),
        along = v(-sign * 0.3, -0.15, 1).normalize(),
        shoulder = now.at[of(`upperarm_${s}`)],
        reach = (arm(s)[0] + arm(s)[1]) * 0.97;
      ski.at.multiplyScalar(size);
      now.step(
        s,
        ski.at
          .clone()
          .add(v(0, frame.sole, 0))
          .sub(sole),
        turn,
        v(sign * 0.08, 0.25, 1),
      );
      const spot = at.multiplyScalar(size),
        raised = lift * size,
        tipOf = () =>
          v(
            spot.x + sign * OUT,
            raised,
            spot.z - Math.sqrt(Math.max(0, tall * tall - (spot.y - raised) ** 2 - OUT * OUT)),
          );
      let hold = grip(s, sign, spot, along, spot.clone().sub(tipOf()).normalize());
      for (let n = 0; n < 4; n += 1) {
        const far = hold.wrist.distanceTo(shoulder);
        if (far > reach)
          spot.add(
            shoulder
              .clone()
              .sub(hold.wrist)
              .multiplyScalar(1 - reach / far),
          );
        hold = grip(s, sign, spot, along, spot.clone().sub(tipOf()).normalize());
      }
      now.hand(s, sign, hold.hold, hold.wrist, v(sign * 0.6, -0.5, -0.7));
      const tip = tipOf();
      return [ski.at.x, ski.at.y, ski.at.z, ski.nose, spot.x, spot.y, spot.z, tip.x, tip.y, tip.z].map(
        (q) => +q.toFixed(3),
      ) as Held;
    }) as [Held, Held];
    return { pose: now.pose, held };
  };
  return { pose: (k: number) => frameAt(k).pose, held: (k: number) => frameAt(k).held, of, size };
};
