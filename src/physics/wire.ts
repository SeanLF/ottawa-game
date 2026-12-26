import type { Start } from "./dolls.ts";
import type { Tile } from "./floor.ts";
import { PEOPLE } from "./groups.ts";
import type { Hull } from "./rides.ts";

/** What the page and the worker tell each other. There is one buffer of poses: it goes there with a `tick` and comes back with the `poses`, so nobody is ever more than one step ahead. */
export type Told =
  | { do: "tile"; tile: Tile }
  | { do: "hull"; hull: Hull }
  | { do: "begin"; slot: number; start: Start }
  | { do: "drop"; slot: number }
  | { do: "tick"; dt: number; rides: Float32Array; out: Float32Array };
export type Tells = { did: "ready" } | { did: "poses"; out: Float32Array; ms: number; wants: [number, number][] };
/** For each person: state, x, y, z, turn, size, how high his chest is, his age; then twelve numbers for each of the 25 bones. */
export const HEAD = 8, BONES = 25, ROW = HEAD + BONES * 12, FLOATS = PEOPLE * ROW;
