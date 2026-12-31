import type { Part } from "../page/curtain.ts";
import plan from "./building.json" with { type: "json" };

export interface Built {
  asked: number;
  done: number;
  earlier: number;
}
export const shadersOf = ({ asked, done, earlier }: Built, settled: boolean): Part => ({
  name: "shaders",
  all: settled ? asked - earlier : Math.max(plan.expected, asked + 1),
  done: done - earlier,
  growing: true,
});
