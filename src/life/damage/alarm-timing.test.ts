import assert from "node:assert/strict";
import { test } from "node:test";
import { APART, LASTS, rings, tells } from "./alarm-timing.ts";

test("an alarm sounds at once, goes on evenly and gives up", () => {
  const blows: number[] = [];
  for (let t = 9.99; t < 60; t += 1 / 60) if (tells(10, t - 1 / 60, t)) blows.push(t);
  assert.ok(blows[0] - 10 < 0.02);
  assert.equal(blows.length, Math.ceil(LASTS / APART));
  assert.ok(blows.at(-1)! < 10 + LASTS);
});
test("a car nobody touched is silent, and another blow starts it anew", () => {
  assert.equal(rings(undefined, 5), false);
  assert.equal(rings(10, 10 + LASTS + 1), false);
  assert.equal(rings(30, 31), true);
});
