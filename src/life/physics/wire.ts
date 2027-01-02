import type { Start } from "./dolls.ts";
import type { Tile } from "./floor.ts";
import { PEOPLE, THINGS } from "./groups.ts";
import type { Hull } from "./rides.ts";
import type { Kick, Skid } from "./skids.ts";
import type { Thrown } from "./things.ts";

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
