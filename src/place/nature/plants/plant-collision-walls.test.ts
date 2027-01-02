import assert from "node:assert/strict";
import { test } from "node:test";
import { holdOn, type Wall } from "./plant-collision-walls.ts";

const home: Wall = { line: [0, 0, 14, 0], top: 6.5, civic: false };

test("a climber moves to the pier between two windows and stays on its wall", () => {
  const h = holdOn([home], 6.4, -0.1, 4, 9)!;
  assert.equal(h.bay, 2.8);
  assert.ok(Math.abs(h.x - 5.6) < 1e-9);
  assert.ok(h.y < 0, "outside the house");
  assert.ok(h.high < home.top);
  const end = holdOn([home], 13.8, -0.1, 9, 3)!;
  assert.ok(end.x + end.wide / 2 <= 14 + 1e-9);
});
test("without a wall whose windows are known there is no climber", () => {
  assert.equal(holdOn([home], 6, -3, 4, 5), null);
  assert.equal(holdOn([{ ...home, line: [0, 0, 3, 0] }], 1.5, 0, 2, 3), null);
});
