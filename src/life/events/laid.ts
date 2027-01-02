import type { Row } from "../../place/street/props/rows.ts";
import type { Place } from "./party.ts";

export interface Laid {
  pieces: [model: string, x: number, y: number, turn: number, size: Row["size"]][];
  people: Place[];
  flags?: [x: number, y: number][];
  lights: [x: number, y: number, turn: number, long: number, wide: number, power: number, ice?: number][];
}
