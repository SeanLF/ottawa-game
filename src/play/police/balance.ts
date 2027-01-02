import assert from "node:assert/strict";
import { flees } from "./getaway-simulation.ts";
import { rules } from "./pursuit.ts";
import { seeded } from "./seeded.ts";

export const runs = (leaves: number, many: number, hides?: number) =>
  Array.from({ length: many }, (_, n) => flees(leaves, { turns: 2, care: 0.9, top: 26, hides }, 300, seeded(n + 301)));
export const inTime = (leaves: number): void => {
  const goal = rules.balance[leaves],
    all = runs(leaves, 61)
      .map((a) => a.lost ?? Infinity)
      .sort((a, b) => a - b),
    middle = all[30];
  assert.ok(goal && middle >= goal[0] && middle <= goal[1], `${leaves} leaves: ${middle.toFixed(0)} s`);
};
