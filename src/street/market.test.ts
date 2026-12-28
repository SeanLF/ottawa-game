import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import modelsRaw from "../placed/models.json" with { type: "json" };
import { placedModels } from "../placed/models.ts";
import { postsOf, type Row } from "../placed/rows.ts";
import { isStall, marketStreets, reaches } from "./market.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../placed/${name}.json`, import.meta.url), "utf8"));
const rows: Row[] = read("rows"),
  models = placedModels.parse(modelsRaw),
  stalls = rows.filter(isStall).map((r) => postsOf(r, models[r.model]));
const road = (forth: number, back: number, wide: number, ...at: number[]) => ({
  lanes: [forth, back] as [number, number],
  wide,
  at,
});
const market = road(1, 0, 2.94, 356.8, 716.7, 352, 725.2, 346.9, 733.9, 308, 801.5, 300.6, 813.6, 297.8, 816.9);
const george = [
  road(1, 2, 3.43, 279.7, 659.6, 285.1, 662.3, 309.5, 671.4, 334, 680.2, 343.6, 684.9),
  road(2, 2, 3.31, 214.7, 625.9, 224, 628.7, 227.6, 630.4, 258.5, 649, 269.2, 654.5, 274.4, 657.5, 279.7, 659.6),
];

test("the lane between the market stalls is a market street, George Street is not", () => {
  assert.deepEqual([...marketStreets([...george, market], stalls)], [2]);
});
test("no stall stands in the lanes of George Street", () => {
  for (const g of george) assert.equal(stalls.filter((s) => reaches(g, s)).length, 0);
});
test("one or two stalls at the kerb close no street", () => {
  const lane = road(1, 1, 3, 0, 0, 40, 0),
    stall = (x: number) => [{ x, y: 3.2, r: 0.6 }];
  assert.equal(marketStreets([lane], [stall(5), stall(9)]).size, 0);
  assert.equal(marketStreets([lane], [stall(5), stall(9), stall(13)]).size, 1);
});
