import type { CityId } from "../contracts/city.ts";
import { beforeFront, dreamed } from "../drawing/wave.ts";
import { CITIES, type City } from "./city.ts";

export type Layer = keyof City["sets"];
type Edge = { x: number; y: number; z: number; w: number };
export interface At {
  style: CityId;
  wave: Edge;
  front: Edge;
  old?: readonly [before: boolean, after: boolean];
}
export const LAYERS = [
  "ground",
  "lanes",
  "kerbs",
  "walls",
  "roofs",
  "fronts",
  "landmarks",
  "furniture",
  "trees",
  "signs",
  "lights",
  "vehicles",
  "people",
  "rails",
  "water",
  "events",
] as const satisfies readonly Layer[];

const cityAt = ({ style, wave, front, old = [false, false] }: At, x: number, y: number): CityId => {
  if (front.w !== 0) {
    const oldOn = beforeFront(front, x, y) ? old[0] : old[1];
    return oldOn ? "old" : style === "old" ? "today" : style;
  }
  if (wave.z > 0) {
    if (dreamed(wave, x, y)) return "solarpunk";
    return style === "solarpunk" ? "today" : style;
  }
  return style;
};

export const setAt = (layer: Layer, x: number, y: number, at: At): CityId | "none" => {
  const city = cityAt(at, x, y),
    set = CITIES[city].sets[layer];
  return set === "own" ? city : set;
};
