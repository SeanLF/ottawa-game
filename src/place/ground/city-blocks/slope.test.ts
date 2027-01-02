import assert from "node:assert/strict";
import { test } from "node:test";
import { drops, lookOf } from "./slope.ts";

const N = 65,
  field = (at: (x: number, y: number) => number) =>
    Float32Array.from({ length: N * N }, (_, k) => at(k % N, Math.floor(k / N)));

test("lawns, paths and ramps up to 30 degrees keep their own look", () => {
  for (const d of [0, 10, 20, 29]) assert.equal(lookOf(d, 20).slant, 0);
});
test("a bank of 36 to 39 degrees is grass, a tall one is rock from 47 degrees on", () => {
  assert.equal(lookOf(36.5, 20).slant, 1);
  assert.equal(lookOf(38, 20).rock, 0);
  assert.equal(lookOf(48, 20).rock, 1);
});
test("a steep bump beside a lock stays grass, because rock ribs on a 3 m bump looked wrong", () => {
  assert.equal(lookOf(60, 3).rock, 0);
});
test("the steeper the ground, the less snow lies, and none lies flat on a cliff", () => {
  const snow = [30, 36, 42, 48, 54].map((d) => lookOf(d, 20).snow);
  for (let k = 1; k < snow.length; k += 1) assert.ok(snow[k] <= snow[k - 1]);
  assert.equal(snow[0], 1);
  assert.equal(snow[4], 0);
});
test("a drop is the height of the slope around a place, and flat ground has none", () => {
  const cliff = drops(
    field((x) => (x < 30 ? 10 : 0)),
    N,
  );
  assert.equal(cliff[32 * N + 30], 10);
  assert.equal(cliff[32 * N + 5], 0);
  assert.equal(cliff[32 * N + 60], 0);
});
test("a slope that runs over the edge of a block has the same drop on both blocks", () => {
  const all = drops(
    field((x) => x * 2),
    N,
  );
  assert.equal(all[32 * N], all[32 * N + 32]);
  assert.equal(all[32 * N + N - 1], all[32 * N + 32]);
});
