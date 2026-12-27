import { Quaternion, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";
import { SEAT } from "./sitting.ts";

export const ACTS = { drives: { frames: 24, fps: 9, speed: 0 } } as const;
/** Where the reins run through his hands, from the middle of the seat on the height of his feet. The carriages end their reins here. */
export const REINS = [0.075, SEAT + 0.27, 0.34] as const;
const RAD = Math.PI / 180,
  UP = new Vector3(0, 1, 0),
  LEFT = new Vector3(1, 0, 0),
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  FEET = 0.46;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  facing = (yaw: number, nod: number): Quaternion =>
    new Quaternion().setFromAxisAngle(UP, yaw * RAD).multiply(new Quaternion().setFromAxisAngle(LEFT, nod * RAD));
/** Whoever drives a horse: upright on the board, elbows in, a rein in each hand, and the road shakes him a little. */
export const coachman = (body: Body) => {
  const { of, rest, foot, start, grip } = rig(body),
    thigh = rest("pelvis").y - rest("thigh_l").y;
  const pose = (_act: keyof typeof ACTS, k: number): Pose => {
    const now = start(),
      u = (k / ACTS.drives.frames) * Math.PI * 2,
      rocks = Math.sin(u),
      bumps = Math.sin(u * 2);
    now.trunk(v(0.004 * rocks, SEAT + 0.048 + thigh + 0.004 * bumps, -0.05), facing(0, -9), (share) =>
      facing(1.5 * rocks * share, -9 * (1 - share) + (7 + 1.2 * bumps) * share),
    );
    now.head(facing(6 * Math.sin(u + 1), 3));
    for (const [s, sign] of SIDES) {
      const [x, y, z] = REINS,
        fingers = v(-sign * 0.4, 0.05, 0.92).normalize(),
        palm = v(-sign, -0.2, -0.3),
        flat = palm.addScaledVector(fingers, -palm.dot(fingers)).normalize();
      const { hold, wrist } = grip(
        s,
        sign,
        v(sign * x, y + 0.006 * bumps, z + 0.01 * Math.sin(u + sign)),
        fingers,
        sign > 0 ? flat.cross(fingers) : fingers.clone().cross(flat),
      );
      now.hand(s, sign, hold, wrist, v(sign * 0.45, -0.85, -0.35));
      const { turn, sole } = foot(s, 0);
      now.step(s, v(sign * 0.14, frame.sole, FEET + 0.04 * sign).sub(sole), turn, v(sign * 0.14, 0.6, 1));
    }
    return now.pose;
  };
  return { pose, of };
};
