import { Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { type Body, type Pose, rig } from "./pose.ts";
import { ease, facing, mix, wrap } from "./stance.ts";

/** Old people who lean on a cane or push a walker with wheels: short steps, a bent back, both feet on the ground for most of the time. */
export const ACTS = {
  cane: { frames: 24, fps: 20, speed: 0.62 },
  "cane-stand": { frames: 32, fps: 7, speed: 0 },
  rolls: { frames: 24, fps: 20, speed: 0.62 },
  "rolls-stand": { frames: 32, fps: 7, speed: 0 },
} as const;
/** The player when he is old: the same back, but steps that get him somewhere, with a cane or without. */
export const STROLLS = {
  strolls: { frames: 24, fps: 22, speed: 1.2 },
  "strolls-stand": { frames: 32, fps: 7, speed: 0 },
  canes: { frames: 24, fps: 21, speed: 1.1 },
  "canes-stand": { frames: 32, fps: 7, speed: 0 },
} as const;
const ALL = { ...ACTS, ...STROLLS };
export type Act = keyof typeof ALL;
type Side = "l" | "r";
/** The share of a step that a foot stands, and how far to its side it goes. */
const STANDS = 0.68,
  WIDE = 0.085,
  SIDES = [
    ["l", 1],
    ["r", -1],
  ] as const;
/** The cane: how long it is, how far to the right and ahead of the left foot its tip comes down. It goes with the left foot. */
export const CANE = { long: 0.87, side: -0.24, ahead: 0.14 } as const;
/** The bars of the walker: half their distance, their height, and how far ahead of him they are. */
export const BARS = { side: 0.235, high: 0.87, ahead: 0.33 } as const;
const reachOf = (act: Act): number => (((ALL[act].speed * ALL[act].frames) / ALL[act].fps) * STANDS) / 2,
  REACH = reachOf("cane");
/** Half of the way that a foot stands, with the cane of the player. */
export const STRIDE = reachOf("canes");
/** Where a foot is at the moment `u` of its own step, from 0 when it comes down: metres ahead, above the ground, and how far the heel is up. */
export const treads = (u: number, reach = REACH): { z: number; y: number; tip: number } => {
  if (u < STANDS) return { z: reach - 2 * reach * (u / STANDS), y: 0, tip: 14 * ease(0.52, STANDS, u) };
  const w = (u - STANDS) / (1 - STANDS);
  return { z: mix(-reach, reach, ease(0, 1, w)), y: 0.045 * Math.sin(Math.PI * w), tip: 14 * (1 - ease(0, 0.6, w)) };
};
/** The tip of the cane beside him. Standing, `u` below 0, it is a little ahead. */
export const tipAt = (u: number, reach = REACH): [x: number, y: number, z: number] => {
  if (u < 0) return [CANE.side, 0, 0.2];
  const { z, y } = treads(wrap(u), reach);
  return [CANE.side, y * 1.3, z + CANE.ahead];
};
/** The top of the cane, where the hand is: over the tip, but it goes only a third as far. */
export const gripAt = (u: number, reach = REACH): [x: number, y: number, z: number] => {
  const [x, y, z] = tipAt(u, reach),
    hz = 0.14 + (z - CANE.ahead) * 0.35,
    hx = x - 0.01;
  return [hx, y * 0.5 + Math.sqrt(CANE.long ** 2 - (hz - z) ** 2 - (hx - x) ** 2), hz];
};
export const elder = (body: Body) => {
  const { of, rest, leg, foot, start, grip } = rig(body),
    long = leg("l")[0] + leg("l")[1],
    ankle = rest("foot_l").y,
    v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const pose = (name: Act, k: number): Pose => {
    const u = k / ALL[name].frames,
      walks = ALL[name].speed > 0,
      reach = walks ? reachOf(name) : 0,
      pushes = name.startsWith("rolls"),
      now = start(),
      sway = walks ? Math.cos((u - STANDS / 2) * Math.PI * 2) : 0.25 * Math.sin(u * Math.PI * 2),
      breath = walks ? 0 : Math.sin(u * Math.PI * 4),
      bend = pushes ? 17 : name.startsWith("strolls") ? 9 : 13;
    const hips = v(
        sway * 0.022,
        ankle + long * 0.955 + (walks ? 0.007 * Math.cos((u - STANDS / 2) * Math.PI * 4) : 0),
        pushes ? -0.06 : -0.04,
      ),
      low = facing([walks ? 4 * Math.cos(u * Math.PI * 2) : 0, bend * 0.45, -sway * 2]),
      chest = facing([walks ? -4 * Math.cos(u * Math.PI * 2) : 0, bend + 0.7 * breath, -sway]);
    now.trunk(hips, low, (share) => low.clone().slerp(chest, share));
    now.head(facing([walks ? 0 : 9 * Math.sin(u * Math.PI * 2), 9, 0]));
    for (const [s, sign] of SIDES as readonly (readonly [Side, 1 | -1])[]) {
      const { z, y, tip } = walks ? treads(wrap(sign > 0 ? u : u + 0.5), reach) : { z: sign * 0.03, y: 0, tip: 0 },
        base = foot(s, (tip * Math.PI) / 180),
        out = facing([sign * 9, 0, 0]),
        sole = base.sole.applyQuaternion(out);
      now.step(
        s,
        v(sign * WIDE, frame.sole + y, z + (pushes ? 0.04 : 0)).sub(sole),
        out.multiply(base.turn),
        v(sign * 0.12, 0.25, 1),
      );
      const shoulder = now.at[of(`upperarm_${s}`)],
        holds = (spot: Vector3, fingers: Vector3, palm: Vector3): void => {
          const along = fingers.normalize(),
            flat = palm.addScaledVector(along, -palm.dot(along)).normalize(),
            { hold, wrist } = grip(s, sign, spot, along, sign > 0 ? flat.cross(along) : along.clone().cross(flat));
          now.hand(s, sign, hold, wrist, v(sign * 0.45, -0.3, -0.85));
        };
      if (pushes)
        holds(v(sign * BARS.side, BARS.high, BARS.ahead), v(-sign * 0.12, -0.3, 0.95), v(-sign * 0.25, -0.95, -0.2));
      else if (s === "r" && name.startsWith("cane"))
        holds(v(...gripAt(walks ? u : -1, reach)), v(0.1, -0.35, 0.93), v(0.35, -0.9, -0.3));
      else {
        const swing = walks ? sign * Math.cos(u * Math.PI * 2) : 0;
        holds(shoulder.clone().add(v(sign * 0.09, -0.62, 0.05 - 0.13 * swing)), v(0, -1, 0.18), v(-sign, 0, 0));
      }
    }
    return now.pose;
  };
  return { pose, of };
};
