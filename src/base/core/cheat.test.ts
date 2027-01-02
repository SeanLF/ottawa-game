import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE, entered, type Way } from "./cheat.ts";

const after = (ways: readonly Way[]): number => ways.reduce((at, way) => entered(at, way), 0);
test("the code works from any start, also after one push up too many", () => {
  assert.equal(after(CODE), CODE.length);
  assert.equal(after([[1, 0], [0, 1], ...CODE]), CODE.length);
  assert.ok(after([...CODE.slice(0, 5), [0, -1], ...CODE.slice(5)]) < CODE.length);
});
