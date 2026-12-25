import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "../register.ts";
import { arrive, gait, type Grows, keen, lasts, wanted } from "./tide.ts";

const grows: Grows = [[0, 5], [60, 8], [180, 32]];
test("the number that should have turned rises from row to row and stays at the last", () => {
  assert.deepEqual([0, 30, 60, 120, 180, 900].map((t) => wanted(grows, t)), [5, 6.5, 8, 20, 32, 32]);
  assert.equal(lasts(grows), 180);
});
test("they slow down when too many have turned and hurry when too few have", () => {
  assert.equal(keen(8, 8), 1);
  assert.ok(keen(12, 8) < keen(9, 8) && keen(9, 8) < 1 && keen(6, 8) > 1);
  assert.ok(keen(500, 8) > 0.3 && keen(0, 8) < 1.5);
});
test("more walk in only when the round lags behind, but the street is never empty", () => {
  assert.equal(arrive(8, 8, 3), 0);
  assert.equal(arrive(4, 20, 3), 11);
  assert.equal(arrive(9, 8, 0), 1);
  assert.equal(arrive(5, 9, 0), 4);
});
test("they come at different speeds, in the shares of the table", () => {
  const own = register.zombies.gaits ?? assert.fail(), all = Array.from({ length: 1000 }, (_, k) => gait(own, k / 1000));
  own.forEach(({ share, pace }) => assert.ok(Math.abs(all.filter((p) => p === pace).length / 1000 - share) < 0.01, `${pace}`));
  assert.equal(gait(own, 1), own[own.length - 1].pace);
  assert.ok(Math.max(...all) > Math.min(...all) * 3);
});
test("the table of the game starts with a handful, is busy within half a minute, and always rises", () => {
  const own = register.zombies.grows;
  assert.ok(own && own[0][0] === 0 && own[0][1] === register.zombies.numbers.zombies);
  own.slice(1).forEach(([at, total], k) => { assert.ok(at > own[k][0] && total > own[k][1]); });
  assert.ok(own[0][1] <= 10 && wanted(own, 30) >= own[0][1] * 2);
});
