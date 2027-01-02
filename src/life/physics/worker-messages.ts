import { PEOPLE, THINGS } from "./collision-groups.ts";
import type { Tile } from "./floor-colliders.ts";
import type { Thrown } from "./loose-objects.ts";
import type { Start } from "./ragdolls.ts";
import type { Kick, Skid } from "./skid-marks.ts";
import type { Hull } from "./vehicle-bodies.ts";

export type Told =
  | { do: "tile"; tile: Tile }
  | { do: "hull"; hull: Hull }
  | { do: "begin"; slot: number; start: Start }
  | { do: "drop"; slot: number }
  | { do: "throw"; slot: number; thing: Thrown }
  | { do: "leave"; slot: number }
  | { do: "skid"; slot: number; car: Skid }
  | { do: "kick"; slot: number; by: Kick }
  | { do: "tick"; dt: number; rides: Float32Array; posts: Float32Array; out: Float32Array };
export type Tells = { did: "ready" } | { did: "poses"; out: Float32Array; ms: number; wants: [number, number][] };
export const HEAD = 8,
  BONES = 25,
  ROW = HEAD + BONES * 12,
  THINGS_AT = PEOPLE * ROW,
  THING_ROW = 10,
  POST_ROW = 6,
  FLOATS = THINGS_AT + THINGS * THING_ROW;
