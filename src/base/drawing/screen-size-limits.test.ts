import assert from "node:assert/strict";
import { test } from "node:test";
import { initial } from "./resolution-steps.ts";
import { edgeOn, linesOf, shareOf, thinnest } from "./screen-size-limits.ts";

const PHONES = [
  [852, 336],
  [734, 343],
  [393, 659],
  [956, 440],
  [360, 740],
];

test("a phone counts the lines it draws, and a computer counts as fine enough for every level", () => {
  assert.equal(linesOf(343, 0.75, true), 257.25);
  assert.equal(linesOf(343, 1, true), 343);
  for (const sharp of [1, 1.25, 2]) assert.equal(linesOf(774, sharp, false), Number.POSITIVE_INFINITY);
});

test("a computer keeps every distance as it is written, whatever the rule", () => {
  for (const rule of [{ lines: 1762 }, { lines: 1762, least: 0.5 }, { lines: 800 }])
    assert.equal(shareOf(rule, linesOf(774, 1.25, false)), 1);
});

test("a distance shrinks with the lines and stops at its floor", () => {
  assert.equal(shareOf({ lines: 800 }, 400), 0.5);
  assert.equal(shareOf({ lines: 800, least: 0.6 }, 400), 0.6);
  assert.equal(shareOf({ lines: 800 }, 900), 1);
});

test("the sharpness of a phone has one step, so no level can go back and forth with it", () => {
  for (const [wide, high] of PHONES) {
    const { most, low } = initial(wide, high, 3, true, false);
    assert.equal(most, low, `${wide} x ${high}`);
  }
});

test("a far house smaller than most of a drawn line is left out on a phone, and a computer keeps its own limit", () => {
  assert.equal(thinnest(0.0022, 0.8, Number.POSITIVE_INFINITY), 0.0022);
  const phone = thinnest(0.0022, 0.8, 368);
  assert.ok(phone > 0.0022);
  assert.ok(Math.abs(edgeOn(phone * 500, 500, 368) - 0.8) < 1e-9);
});
