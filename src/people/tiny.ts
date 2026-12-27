import { Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { treads } from "./elder.ts";
import { holdsWith, type Side } from "./little.ts";
import { type Body, type Pose, rig } from "./pose.ts";
import { ease, facing, wrap } from "./stance.ts";

/** What a toddler does. `speed` is in metres a second of a grown one, since in the poses it is as large as that. */
export const TINY = {
  stand: { frames: 36, fps: 12, speed: 0 },
  waddle: { frames: 28, fps: 28, speed: 0.9 },
  run: { frames: 24, fps: 28, speed: 1.4 },
  "led-stand": { frames: 32, fps: 7, speed: 0 },
  led: { frames: 28, fps: 28, speed: 0.9 },
  holds: { frames: 32, fps: 9, speed: 0 },
  carries: { frames: 28, fps: 28, speed: 0.9 },
  giggle: { frames: 40, fps: 26, speed: 0 },
  ah: { frames: 24, fps: 24, speed: 0 },
  choo: { frames: 24, fps: 24, speed: 0 },
} as const;
export type Act = keyof typeof TINY;
const SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const,
  /** His feet go wide apart, and it rolls from one to the other. */ WIDE = 0.12,
  ROLLS = 10,
  CONTACT = 0.62;
const TURN = Math.PI * 2,
  /** Where the held hand goes, from the middle of him at his shoulder: he has to reach high up. */ HELD = [
    -0.27, 0.24, 0.12,
  ] as const,
  /** The hands under a car, over his shoulders. */ UNDER = [0.24, 0.52, 0.02] as const;
export const tiny = (body: Body) => {
  const made = rig(body),
    { of, rest, leg, foot, start } = made,
    holding = holdsWith(made),
    long = leg("l")[0] + leg("l")[1],
    ankle = rest("foot_l").y,
    v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  type Now = ReturnType<typeof start>;
  const arms = (
    now: Now,
    does: (s: Side, sign: 1 | -1, shoulder: Vector3) => [spot: Vector3, fingers: Vector3, palm: Vector3, pole: Vector3],
  ): void => {
    for (const [s, sign] of SIDES) holding(now, s, sign)(...does(s, sign, now.at[of(`upperarm_${s}`)]));
  };
  const feet = (now: Now, u: number, reach: number): void => {
    for (const [s, sign] of SIDES) {
      const { z, y, tip } = reach ? treads(wrap(sign > 0 ? u : u + 0.5), reach) : { z: 0.02 * sign, y: 0, tip: 0 },
        base = foot(s, (tip * Math.PI) / 180),
        out = facing([sign * 15, 0, 0]),
        sole = base.sole.applyQuaternion(out);
      now.step(s, v(sign * WIDE, frame.sole + y * 1.8, z).sub(sole), out.multiply(base.turn), v(sign * 0.25, 0.25, 1));
    }
  };
  /** The belly goes first, the arms are out for balance, and the whole of it rolls over the foot that stands. */
  const goes = (name: Act, u: number): Now => {
    const { frames, fps, speed } = TINY[name],
      reach = (((speed * frames) / fps) * CONTACT) / 2,
      runs = name === "run",
      now = start(),
      side = speed ? Math.cos((u - CONTACT / 2) * TURN) : 0.3 * Math.sin(u * TURN),
      lifts = speed ? Math.cos((u - CONTACT / 2) * TURN * 2) : 0;
    const low = facing([speed ? 9 * Math.cos(u * TURN) : 0, runs ? 9 : -5, -ROLLS * 0.6 * side]),
      chest = facing([speed ? -7 * Math.cos(u * TURN) : 0, runs ? 16 : 2, ROLLS * 0.5 * side]);
    now.trunk(v(0.045 * side, ankle + long * (reach ? 0.925 : 0.965) + 0.014 * lifts, -0.02), low, (share) =>
      low.clone().slerp(chest, share),
    );
    now.head(facing([speed ? 0 : 12 * Math.sin(u * TURN), runs ? -4 : -3, ROLLS * 0.6 * side]));
    feet(now, u, speed ? reach : 0);
    return now;
  };
  const moves = (name: "stand" | "waddle" | "run", u: number): Pose => {
    const now = goes(name, u),
      high = name === "run" ? 0.12 : name === "waddle" ? -0.16 : -0.42,
      out = name === "stand" ? 0.2 : 0.36,
      flaps = name === "stand" ? 0 : 0.05 * Math.sin(u * TURN * 2);
    arms(now, (_, sign, at) => [
      at.clone().add(v(sign * out, high + flaps * sign, name === "stand" ? 0.05 : 0.2)),
      v(sign * 0.55, name === "stand" ? -0.8 : 0.25, 0.5),
      v(0, -1, 0.15),
      v(sign * 0.4, -0.7, -0.5),
    ]);
    return now.pose;
  };
  const led = (u: number, walks: boolean): Pose => {
    const now = goes(walks ? "led" : "led-stand", u);
    now.head(facing([-16, -16, 0]));
    arms(now, (s, sign, at) =>
      s === "r"
        ? [v(HELD[0], at.y + HELD[1], at.z + HELD[2]), v(-0.2, 0.97, 0.1), v(0.3, 0, 0.95), v(-0.7, -0.4, -0.4)]
        : [at.clone().add(v(0.32, -0.26, 0.12)), v(0.6, -0.4, 0.5), v(0, -1, 0.1), v(0.4, -0.7, -0.5)],
    );
    return now.pose;
  };
  /** A car lies on its two hands, and it looks quite pleased. */
  const holds = (u: number, walks: boolean): Pose => {
    const now = goes(walks ? "carries" : "holds", u);
    now.head(facing([0, -8, 0]));
    arms(now, (_, sign, at) => [
      v(sign * UNDER[0], at.y + UNDER[1], at.z + UNDER[2]),
      v(sign * 0.35, 0.1, -0.93),
      v(0, 1, 0),
      v(sign * 0.9, 0.1, 0.3),
    ]);
    return now.pose;
  };
  /** Hands on the belly, head back, and the legs kick at nothing. */
  const giggle = (u: number): Pose => {
    const now = start(),
      shakes = Math.sin(u * TURN * 8),
      low = facing([0, -16, 5 * Math.sin(u * TURN)]),
      chest = facing([0, -6 + 3 * shakes, 0]);
    now.trunk(v(0, ankle + long * 0.93, -0.02), low, (share) => low.clone().slerp(chest, share));
    now.head(facing([7 * Math.sin(u * TURN * 2), -17 + 4 * shakes, 0]));
    for (const [s, sign] of SIDES) {
      const kicks = Math.sin((u * 3 + (sign > 0 ? 0 : 0.5)) * TURN);
      now.step(
        s,
        v(sign * 0.15, ankle + 0.2 + 0.1 * kicks, 0.3 + 0.16 * kicks),
        facing([sign * 14, 26 + 14 * kicks, 0]),
        v(sign * 0.3, 0.6, 1),
      );
    }
    arms(now, (_, sign, at) => [
      v(sign * 0.075, at.y - 0.36 + 0.012 * shakes, at.z + 0.22),
      v(-sign * 0.93, 0.1, 0.25),
      v(0, 0, -1),
      v(sign * 0.85, -0.3, -0.2),
    ]);
    return now.pose;
  };
  /** The breath before it, and what comes out. */
  const sneeze = (u: number, out: boolean): Pose => {
    const now = start(),
      jerks = out ? 0 : 0.5 + 0.5 * Math.sin(u * TURN * 3),
      nod = out ? 40 : -14 - 5 * jerks,
      low = facing([0, out ? 18 : -8, 0]),
      chest = facing([0, nod, 0]);
    now.trunk(v(0, ankle + long * (out ? 0.86 : 0.965), out ? -0.12 : 0.02), low, (share) =>
      low.clone().slerp(chest, share),
    );
    now.head(facing([0, out ? 34 : -26 - 6 * jerks, 0]));
    feet(now, 0, 0);
    arms(now, (_, sign, at) =>
      out
        ? [at.clone().add(v(sign * 0.3, -0.16, -0.38)), v(sign * 0.4, 0.2, -0.9), v(0, 1, 0), v(sign * 0.6, 0.4, 0.3)]
        : [
            at.clone().add(v(sign * 0.34, -0.12 + 0.05 * jerks, 0.2)),
            v(sign * 0.6, 0.4, 0.4),
            v(0, -0.5, 1),
            v(sign * 0.5, -0.7, -0.4),
          ],
    );
    return now.pose;
  };
  const does: Record<Act, (u: number) => Pose> = {
    stand: (u) => moves("stand", u),
    waddle: (u) => moves("waddle", u),
    run: (u) => moves("run", u),
    "led-stand": (u) => led(u, false),
    led: (u) => led(u, true),
    holds: (u) => holds(u, false),
    carries: (u) => holds(u, true),
    giggle,
    ah: (u) => sneeze(ease(0, 1, u), false),
    choo: (u) => sneeze(u, true),
  };
  return { of, pose: (name: Act, k: number): Pose => does[name](k / TINY[name].frames) };
};
