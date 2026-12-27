import { Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { treads } from "./elder.ts";
import { type Body, type Pose, rig } from "./pose.ts";
import { facing, wrap } from "./stance.ts";

/** What a child does that no grown person does: it sits on the ground after a fall, and walks with one hand up in somebody else's. */
export const LITTLE = {
  sits: { frames: 32, fps: 8, speed: 0 },
  led: { frames: 24, fps: 26, speed: 1.2 },
  "led-stand": { frames: 32, fps: 7, speed: 0 },
} as const;
export type Act = keyof typeof LITTLE;
export type Side = "l" | "r";
export type Rigged = ReturnType<typeof rig>;
/** Puts a palm at a spot, with its fingers one way and its face the other. */
export const holdsWith =
  ({ grip }: Rigged) =>
  (now: ReturnType<Rigged["start"]>, s: Side, sign: 1 | -1) =>
  (spot: Vector3, fingers: Vector3, palm: Vector3, pole: Vector3): void => {
    const along = fingers.normalize(),
      flat = palm.addScaledVector(along, -palm.dot(along)).normalize(),
      { hold, wrist } = grip(s, sign, spot, along, sign > 0 ? flat.cross(along) : along.clone().cross(flat));
    now.hand(s, sign, hold, wrist, pole);
  };
const WIDE = 0.075,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  /** His hips over the ground when he sits, and how far behind the point that the game moves. */ SEAT = 0.12,
  BEHIND = -0.3,
  /** Where the hand that is held goes, from the middle of him at the height of his shoulder, as for the children of the crowd in holds.ts. */ HELD =
    [-0.27, -0.25, 0.1] as const;
export const little = (body: Body) => {
  const made = rig(body),
    { of, rest, leg, foot, start } = made,
    holding = holdsWith(made),
    long = leg("l")[0] + leg("l")[1],
    ankle = rest("foot_l").y,
    v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  /** His legs lie apart before him, his hands are on the ground, and he looks up at whoever stands there. */
  const sits = (u: number): Pose => {
    const now = start(),
      rocks = Math.sin(u * Math.PI * 2),
      low = facing([0, -10, 0]),
      chest = facing([0, 7 + rocks, 0]);
    now.trunk(v(0, SEAT, BEHIND), low, (share) => low.clone().slerp(chest, share));
    now.head(facing([10 * rocks, -14, 0]));
    for (const [s, sign] of SIDES) {
      now.step(s, v(sign * 0.24, 0.075, BEHIND + long * 0.93), facing([sign * 16, -62, 0]), v(sign * 0.1, 1, 0.1));
      holding(now, s, sign)(
        v(sign * 0.3, 0.035, BEHIND + 0.06),
        v(sign * 0.45, -0.12, 0.9),
        v(0, -1, 0),
        v(sign * 0.5, 0.1, -0.9),
      );
    }
    return now.pose;
  };
  const led = (u: number, walks: boolean): Pose => {
    const { frames, fps, speed } = LITTLE.led,
      reach = walks ? (((speed * frames) / fps) * 0.68) / 2 : 0,
      now = start(),
      swing = Math.cos(u * Math.PI * 2),
      low = facing([walks ? 6 * swing : 0, 1, 0]),
      chest = facing([walks ? -5 * swing : 0, 3, -4]);
    now.trunk(
      v(
        walks ? 0.016 * Math.cos((u - 0.34) * Math.PI * 2) : 0,
        ankle + long * 0.965 + (walks ? 0.012 * Math.cos((u - 0.34) * Math.PI * 4) : 0),
        -0.01,
      ),
      low,
      (share) => low.clone().slerp(chest, share),
    );
    now.head(facing([walks ? -8 : -14 + 8 * Math.sin(u * Math.PI * 2), -4, 0]));
    for (const [s, sign] of SIDES) {
      const { z, y, tip } = walks ? treads(wrap(sign > 0 ? u : u + 0.5), reach) : { z: sign * 0.02, y: 0, tip: 0 },
        base = foot(s, (tip * Math.PI) / 180),
        out = facing([sign * 7, 0, 0]),
        sole = base.sole.applyQuaternion(out);
      now.step(s, v(sign * WIDE, frame.sole + y * 1.4, z).sub(sole), out.multiply(base.turn), v(sign * 0.08, 0.25, 1));
      const shoulder = now.at[of(`upperarm_${s}`)];
      if (s === "r")
        holding(now, s, sign)(
          v(HELD[0], shoulder.y + HELD[1], shoulder.z + HELD[2]),
          v(-0.35, 0.9, 0.2),
          v(0.3, 0, 0.95),
          v(-0.4, -0.8, -0.4),
        );
      else
        holding(now, s, sign)(
          shoulder.clone().add(v(sign * 0.09, -0.6, walks ? 0.04 - 0.16 * swing : 0.03)),
          v(0, -1, 0.15),
          v(-sign, 0, 0),
          v(sign * 0.45, -0.3, -0.85),
        );
    }
    return now.pose;
  };
  return {
    of,
    pose: (name: Act, k: number): Pose => {
      const u = k / LITTLE[name].frames;
      return name === "sits" ? sits(u) : led(u, name === "led");
    },
  };
};
