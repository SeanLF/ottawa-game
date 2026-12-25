import assert from "node:assert/strict";
import { test } from "node:test";
import { near, pieces, sideways, unpacked } from "./lines.ts";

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
test("left of a trail to the east is north", () => assert.deepEqual(sideways([[0, 0], [6, 0]])[0].map((v) => v + 0), [0, 1]));
