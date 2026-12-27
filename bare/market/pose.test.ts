import assert from "node:assert/strict";
import { test } from "node:test";
import { posed } from "./pose.ts";

const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
  turned = [0, 0, 1, 5, 0, 1, 0, 0, -1, 0, 0, 0],
  rig = { bones: [...still, ...turned], joints: [0, 1, 0, 0, 1, 0, 0, 0], shares: [0.5, 0.5, 0, 0, 1, 0, 0, 0] };
test("a corner goes with its bones, by their shares", () => {
  assert.deepEqual([...posed([1, 2, 3, 1, 0, 0], rig, 1)], [4.5, 2, 1, 5, 0, -1]);
});
test("a direction turns but does not shift", () => {
  assert.deepEqual([...posed([0, 0, 0, 1, 0, 0], rig, 0)], [0, 0, 0, 0, 0, -1]);
});
