import assert from "node:assert/strict";
import { test } from "node:test";
import { filtered, holds, nudged } from "./alpha-coverage.ts";

const sheet = (...alphas: number[]) => new Uint8ClampedArray(alphas.flatMap((a) => [9, 9, 9, a]));
const many = (high: number, all = 400) => sheet(...Array.from({ length: all }, (_, k) => (k < high ? 200 : 20)));

test("a packed level holds its cut-off when nearly as many points stand above it as before", () => {
  assert.ok(holds(many(200), many(202), [0.42], 0.01));
  assert.ok(!holds(many(200), many(203), [0.42], 0.01));
  assert.ok(!holds(many(200), many(197), [0.42], 0.01));
});
test("a level of eight points across may move by two points, because one of them is already more than the share", () => {
  assert.ok(holds(many(10, 64), many(12, 64), [0.42], 0.01));
  assert.ok(!holds(many(10, 64), many(13, 64), [0.42], 0.01));
});
test("every cut-off has to hold, not only the first", () => {
  const from = sheet(...Array.from({ length: 400 }, () => 108)),
    back = sheet(...Array.from({ length: 400 }, () => 104));
  assert.ok(!holds(from, back, [0.4, 0.42], 0.01));
  assert.ok(holds(from, back, [0.4], 0.01));
});
test("only a point that changed sides is nudged, and towards the side it came from", () => {
  const from = sheet(110, 100, 30),
    back = sheet(104, 109, 60);
  assert.deepEqual(
    [...nudged(from, from, back, [0.42])].filter((_, k) => k % 4 === 3),
    [117, 90, 30],
  );
});

test("a new colour under the holes is seen, because the filter mixes it into the edge of a leaf", () => {
  const leaf = (under: number) =>
      Uint8ClampedArray.from({ length: 8 * 8 * 4 }, (_, q) => {
        const open = (q >> 2) % 8 > 3;
        return q % 4 === 3 ? (open ? 0 : 255) : open ? under : 90;
      }),
    dark = leaf(0);
  assert.equal(filtered(dark, dark, 8, 0.42).off, 0);
  assert.ok(filtered(dark, leaf(90), 8, 0.42).off > 1);
});
