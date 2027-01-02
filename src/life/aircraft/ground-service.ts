import { chance } from "../../base/core/hash-noise.ts";
import type { Stand } from "./airport-schedule.ts";
import type { Berth, Item, Kind } from "./apron-layout.ts";
import { KINDS } from "./helicopter-kinds.ts";

export const DRIVEN = ["apron-tug", "apron-belt", "apron-truck", "apron-gpu"] as const;
export interface Spot {
  model: (typeof DRIVEN)[number];
  x: number;
  y: number;
  face: number;
}
const WHEELS = [
    { nose: 13.7, main: [-1, 3.6] },
    { nose: 11.1, main: [-0.6, 4.4] },
  ],
  TUG = 5.3,
  SMALL = 0.35;
const TAKEN: Partial<Record<Kind, Spot["model"]>> = {
  train: "apron-tug",
  belt: "apron-belt",
  truck: "apron-truck",
  power: "apron-gpu",
};
export const berthsOf = (stands: readonly Stand[]): Berth[] =>
  stands.map(([x, y, turn], k) => {
    const kind = chance(k, 32) < SMALL ? 1 : 0,
      { long, wing } = KINDS[kind];
    return { x, y, turn, long: 2 * long, span: 2 * wing[1][1], wheels: WHEELS[kind] };
  });
const cents = (v: number): number => Math.round(v * 100) / 100;
export const vehiclesOf = (items: readonly Item[]): Spot[] =>
  items.flatMap(({ kind, x, y, turn }) => {
    const model = TAKEN[kind],
      ahead = kind === "train" ? TUG : 0;
    return model
      ? [{ model, x: cents(x + Math.cos(turn) * ahead), y: cents(y + Math.sin(turn) * ahead), face: cents(turn) }]
      : [];
  });
