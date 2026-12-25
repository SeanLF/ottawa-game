import assert from "node:assert/strict";
import { test } from "node:test";
import { corrected } from "./shops.ts";

test("the café of the note hangs on its own house, and the one of the same name on Bank Street stays", () => {
  const elgin = [107.08, 284.2, 98.96, 289.13, 75.06, 23.28, "Little Victories Coffee Roasters", "food_and_drink/coffee_shop"] as const, other = [-320.38, 5.84, -313.87, 9.69, 71, 12, "Little Victories Coffee Roasters", "food_and_drink/coffee_shop"] as const;
  const [moved, kept] = corrected([[...elgin], [...other]]);
  assert.ok(Math.hypot((moved[0] + moved[2]) / 2 - 89.57, (moved[1] + moved[3]) / 2 - 294.93) < 0.5);
  const facing = ([ax, ay, bx, by]: readonly (number | string)[]) => Math.atan2(-(Number(bx) - Number(ax)), Number(by) - Number(ay));
  assert.ok(Math.abs(facing(moved) - facing(elgin)) < 0.05, "it faces the same street");
  assert.deepEqual(moved.slice(4), elgin.slice(4));
  assert.deepEqual(kept, [...other]);
});
