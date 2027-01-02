import { port } from "../../base/core/system.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import type { Folk } from "./person.ts";

type World = Parameters<typeof import("./crowd").folk>[1];
type Posts = ReturnType<NonNullable<World["posts"]>>;

export interface Walkers {
  here: () => boolean;
  people: () => Folk["people"];
  herd: () => Folk["herd"] | readonly never[];
  alight: (...to: Parameters<Folk["alight"]>) => ReturnType<Folk["alight"]>;
  step: (dt: number) => void;
}
export const walkers = port<Walkers>("walkers");
export const still = port<(x: number, y: number) => { x: number; y: number; r: number; moving?: boolean }[]>("still");
export const loads = port<(x: number, y: number) => Posts>("loads");
export const riding = port<NonNullable<World["rush"]>>("riding");
export const signed = port<() => Iterable<{ signs?: Sign[] }>>("signed");
export const chill = port<() => number>("chill");
export const uncovered = port<() => boolean>("uncovered");
