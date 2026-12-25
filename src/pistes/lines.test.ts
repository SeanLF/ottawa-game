import assert from "node:assert/strict";
import { test } from "node:test";
import { covered, finer, near, pieces, sideways, unpacked } from "./lines.ts";

const [one] = unpacked([[3, 100, 0, 60, 0, 60, 0, 0, 60]]);
test("a trail unpacks from tenths and steps", () => {
  assert.deepEqual(one.at, [[10, 0], [16, 0], [22, 0], [22, 6]]);
  assert.deepEqual([one.classic, one.skating, unpacked([[1, 0, 0, 10, 0]])[0].skating], [true, true, false]);
});
test("only what lies within reach is drawn, and a gap makes two pieces", () => {
  const [loop] = unpacked([[1, 0, 0, 60, 0, 600, 0, 600, 0, -1200, 30, -60, 0]]);
  assert.equal(pieces(loop, 0, 0, 20).length, 2);
  assert.ok(near(loop, -15, 0, 20) && !near(loop, -50, 0, 20));
});
test("a finer run goes the same way and leaves no long gap", () => {
  const run = finer([[0, 0], [6, 0], [6, 5]], 2);
  assert.deepEqual([run.length, run[0], run[3], run[run.length - 1]], [7, [0, 0], [6, 0], [6, 5]]);
  run.forEach(([x, y], k) => { if (k) assert.ok(Math.hypot(x - run[k - 1][0], y - run[k - 1][1]) <= 2 + 1e-9); });
});
test("a place on the ribbon is known, west and south of the middle too", () => {
  const on = covered();
  on.add(-12.4, -3.2);
  assert.deepEqual([on.has(-12.9, -3.9), on.has(-11.9, -3.2), on.has(12.4, 3.2)], [true, false, false]);
  on.clear();
  assert.equal(on.has(-12.4, -3.2), false);
});
test("left of a trail to the east is north", () => assert.deepEqual(sideways([[0, 0], [6, 0]])[0].map((v) => v + 0), [0, 1]));
