import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "../register.ts";
import { arrive, type Grows, keen, lasts, wanted } from "./tide.ts";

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
test("the table of the game starts gently and always rises", () => {
  const own = register.zombies.grows;
  assert.ok(own && own[0][0] === 0 && own[0][1] === register.zombies.numbers.zombies);
  own.slice(1).forEach(([at, total], k) => { assert.ok(at > own[k][0] && total > own[k][1]); });
  assert.ok(wanted(own, 60) <= own[0][1] * 2);
});
