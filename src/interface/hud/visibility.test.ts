import assert from "node:assert/strict";
import { test } from "node:test";
import { type Facts, STAYS, seenNow, toneOf } from "./visibility.ts";

const calm: Facts = { since: Infinity, stays: STAYS.health, rests: true, peek: false };
test("a healthy walk has a clean screen", () => {
  assert.equal(seenNow("needed", calm), false);
});
test("health stays while he is hurt, and a moment after he is well", () => {
  assert.equal(seenNow("needed", { ...calm, rests: false }), true);
  assert.equal(seenNow("needed", { ...calm, since: 1 }), true);
  assert.equal(seenNow("needed", { ...calm, since: STAYS.health + 1 }), false);
});
test("holding the wheel shows everything he did not switch off", () => {
  assert.equal(seenNow("needed", { ...calm, peek: true }), true);
  assert.equal(seenNow("never", { ...calm, peek: true, rests: false, since: 0 }), false);
});
test("always means always", () => {
  assert.equal(seenNow("always", calm), true);
});
test("one heart of five is red, three are green", () => {
  assert.equal(toneOf(1, 5), "#ff453a");
  assert.equal(toneOf(2, 5), "#ff9f0a");
  assert.equal(toneOf(3, 5), "#34c759");
});
