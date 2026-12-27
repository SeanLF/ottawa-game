import type { Start } from "./dolls.ts";
import type { Tile } from "./floor.ts";
import { PEOPLE, THINGS } from "./groups.ts";
import type { Hull } from "./rides.ts";
import type { Kick, Skid } from "./skids.ts";
import type { Thrown } from "./things.ts";

/** What the page and the worker tell each other. There is one buffer of poses: it goes there with a `tick` and comes back with the `poses`, so nobody is ever more than one step ahead. */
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
/** For each person: state, x, y, z, turn, size, how high his chest is, his age; then twelve numbers for each of the 25 bones. */
/** After the people the things, and the cars that slide, which share their rows: 1 while it moves and 2 when it lies, x, y, z, its turn as four numbers, and how fast it goes east and south. */
export const HEAD = 8,
  BONES = 25,
  ROW = HEAD + BONES * 12,
  THINGS_AT = PEOPLE * ROW,
  THING_ROW = 10,
  FLOATS = THINGS_AT + THINGS * THING_ROW;
