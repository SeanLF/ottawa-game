import type { Wave } from "../game-table.ts";
import type { Stage } from "./replay-stage.ts";

export type Act = (stage: Stage) => unknown;
export interface Scene {
  name: string;
  seconds: number;
  query?: string;
  age?: "adult" | "child";
  at?: { x: number; y: number };
  waves?: Wave[];
  numbers?: Record<string, number>;
  best?: string;
  setup?: Act;
  acts?: Record<number, Act>;
  each?: (stage: Stage, frame: number) => unknown;
}
const FIRST = ["Female_Adult_01", "Male_Adult_02", "Female_Adult_03", "Male_Adult_04", "Female_Adult_05"];

export const townsfolk = ({ company, home }: Stage, spots: readonly (readonly [number, number])[]): void => {
  spots.forEach(([x, y], k) => {
    company.alight(FIRST[k % FIRST.length], { x: home.x + x, y: home.y + y, z: 0, face: k });
  });
};
export const family = ({ company, home }: Stage, x: number, y: number, small = "Child_Female_01"): void => {
  const parent = company.alight("Female_Adult_07", { x: home.x + x, y: home.y + y, z: 0, face: 0 }),
    child = company.alight(small, { x: home.x + x + 0.8, y: home.y + y, z: 0, face: 0 }),
    part = company.parts.get(child);
  if (part) part.lead = parent;
};
export const posted = ({ company, home }: Stage, x: number, y: number, habit = "officer"): void => {
  company.alight("Male_Adult_11", { x: home.x + x, y: home.y + y, z: 0, face: 3 }, habit);
};
export const hounds = ({ company, home }: Stage, spots: readonly (readonly [number, number])[]): void => {
  for (const [x, y] of spots) company.fetches(home.x + x, home.y + y);
};
export const RING = [
  [9, 1],
  [12, -6],
  [-6, 9],
  [-9, -8],
  [3, -11],
  [17, 4],
  [-4, 3],
  [2, 14],
] as const;
