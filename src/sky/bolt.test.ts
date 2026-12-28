import assert from "node:assert/strict";
import { test } from "node:test";
import { bolt, glowAt, LASTS } from "./bolt.ts";

const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
test("a bolt runs unbroken from the cloud to the ground, and its forks stay above the ground", () => {
  const { trunk, forks } = bolt([0, 500, 0], [80, 10, -40], dice(7));
  assert.deepEqual(trunk.slice(0, 3), [0, 500, 0]);
  assert.deepEqual(trunk.slice(-3), [80, 10, -40]);
  for (let k = 6; k < trunk.length; k += 6) assert.deepEqual(trunk.slice(k, k + 3), trunk.slice(k - 3, k));
  assert.ok(forks.every((v, k) => k % 3 !== 1 || v > -40));
});
test("one strike glows, dims and glows once more, never a fast flicker, then it is dark", () => {
  assert.deepEqual([glowAt(0), glowAt(LASTS), glowAt(5), glowAt(-1)], [1, 0, 0, 0]);
  const seen = Array.from({ length: 75 }, (_, k) => glowAt(k / 100)),
    peaks = seen.filter((v, k) => v > (seen[k - 1] ?? 0) && v >= (seen[k + 1] ?? 0));
  assert.ok(peaks.length <= 2, String(peaks));
});
