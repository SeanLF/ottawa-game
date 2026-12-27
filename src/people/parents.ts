import { Quaternion, Vector3 } from "three";
import { type Hold } from "./holds.ts";
import { type Body, type Pose, rig } from "./pose.ts";
import { facing } from "./stance.ts";

/** A small child on somebody's shoulders. The one below walks and stands as always, with both hands at the child's ankles. */
export const BELOW: Record<string, Hold> = Object.fromEntries(
  (["walk", "stand"] as const).map((base) => [
    base === "walk" ? "shoulders" : "shoulders-stand",
    {
      base,
      most: base === "stand" ? 24 : undefined,
      arms: {
        l: [
          [0.14, -0.1, 0.2],
          [-0.2, 0.93, 0.3],
          [-0.45, 0, -0.9],
        ],
        r: [
          [-0.14, -0.1, 0.2],
          [0.2, 0.93, 0.3],
          [0.45, 0, -0.9],
        ],
      },
    } satisfies Hold,
  ]),
);
export const ABOVE = { high: { frames: 32, fps: 7, speed: 0 } } as const;
/** The bones that carry a child and a pair of headphones, as they are counted in the tables of the movements. */
export const CHEST = 5,
  HEAD = 8;
/** Where the child sits, from the joint of the head below it, and how big such a child is beside the one who carries it. */
export const SEAT = [0, -0.06, -0.125] as const,
  SMALL = 0.66;
const SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  v = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Its seat is the origin: the thighs go round the neck, the shins hang down before the chest, the hands are on the hair of the one below. */
export const rider = (body: Body) => {
  const { of, rest, leg, foot, start, grip } = rig(body),
    size = (leg("l")[0] + leg("l")[1]) / 0.69,
    drop = rest("pelvis").y - rest("thigh_l").y;
  const pose = (_: keyof typeof ABOVE, k: number): Pose => {
    const u = (k / ABOVE.high.frames) * Math.PI * 2,
      now = start(),
      low = facing([0, -4, 1.5 * Math.sin(u)]),
      chest = facing([3 * Math.sin(u), 7 + 1.2 * Math.sin(u * 2), -1.5 * Math.sin(u)]);
    now.trunk(v(0, 0.048 + drop, 0), low, (share) => low.clone().slerp(chest, share));
    now.head(facing([14 * Math.sin(u), 10, 0]));
    for (const [s, sign] of SIDES) {
      const base = foot(s, 0.35),
        out = facing([sign * 12, 0, 0]);
      now.step(
        s,
        v(sign * 0.22, -0.3 + 0.012 * Math.sin(u * 2 + sign), 0.44).multiplyScalar(size),
        out.multiply(base.turn) as Quaternion,
        v(sign * 0.45, 0.78, 0.47),
      );
      const fingers = v(-sign * 0.3, -0.3, 0.9).normalize(),
        palm = v(-sign * 0.85, -0.5, 0),
        flat = palm.addScaledVector(fingers, -palm.dot(fingers)).normalize(),
        { hold, wrist } = grip(
          s,
          sign,
          v(sign * 0.13, 0.35, 0.24).multiplyScalar(size),
          fingers,
          sign > 0 ? flat.cross(fingers) : fingers.clone().cross(flat),
        );
      now.hand(s, sign, hold, wrist, v(sign * 0.7, -0.6, -0.3));
    }
    return now.pose;
  };
  return { pose, of };
};
