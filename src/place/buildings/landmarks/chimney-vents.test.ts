import assert from "node:assert/strict";
import { test } from "node:test";
import { EACH, vented } from "./chimney-vents.ts";

test("every vent has its own puffs, at its mouth in the page's axes, sooty only where it says", () => {
  const { at, soot } = vented([
    [1, 2, 3, 4],
    [5, 6, 7, 8, 1],
  ]);
  assert.equal(at.length, EACH * 2 * 4);
  assert.deepEqual(at.slice(0, 4), [1, 3, -2, 4]);
  assert.deepEqual(at.slice(-4), [5, 7, -6, 8]);
  assert.deepEqual([soot[0], soot[EACH]], [0, 1]);
});
