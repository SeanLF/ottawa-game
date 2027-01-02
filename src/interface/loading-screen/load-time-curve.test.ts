import assert from "node:assert/strict";
import { test } from "node:test";
import { type Curve, guess, keeps, kindOf, pastOf, read, recorder, seconds, told } from "./load-time-curve.ts";

const slowEnd = (ms: number): number => (ms < 3000 ? (ms / 3000) * 0.95 : 0.95);
const run = (long: number, shareAt: (ms: number) => number): Curve => {
  const r = recorder();
  for (let ms = 0; ms < long; ms += 50) r.mark(shareAt(ms), ms);
  return r.done(long);
};
test("a bar that counted 95% after 3 of 15 seconds tells the true time the next time", () => {
  const past = run(15_000, slowEnd);
  for (const ms of [2000, 3000, 6000, 9000, 14_000]) {
    const { left, share } = guess(past, slowEnd(ms), Math.max(0, ms - 3000), ms);
    assert.ok(Math.abs(left - (15_000 - ms)) < 900, `${ms}: ${left}`);
    assert.ok(Math.abs(share - ms / 15_000) < 0.07, `${ms}: ${share}`);
  }
});
test("a slower start makes the rest longer, within reason", () => {
  const past = run(10_000, (ms) => ms / 10_000);
  assert.ok(Math.abs(guess(past, 0.5, 0, 10_000).left - 10_000) < 600);
  assert.ok(guess(past, 0.5, 0, 90_000).left <= 15_000);
});
test("a load that takes longer than ever never reaches the end by itself", () => {
  const past = run(5000, (ms) => ms / 5000);
  const { left, share } = guess(past, 1, 60_000, 65_000);
  assert.equal(left, 0);
  assert.ok(share < 1);
});
test("the seconds count down and do not flicker upwards", () => {
  assert.equal(seconds(8200, null), 9);
  assert.equal(seconds(9400, 9), 9);
  assert.equal(seconds(7900, 9), 8);
  assert.equal(seconds(13_100, null), 15);
  assert.equal(seconds(30_000, 9), 30);
});
test("a new version is timed apart, and anything unreadable counts as a first visit", () => {
  const made = run(4000, (ms) => ms / 4000),
    one = keeps(null, "a", kindOf(null, "a"), made);
  assert.equal(kindOf(one, "a"), "same");
  assert.equal(kindOf(one, "b"), "new");
  const two = keeps(one, "a", "same", made);
  assert.deepEqual(Object.keys(two.runs), ["new", "same"]);
  assert.equal(pastOf(one, "same"), made);
  assert.equal(pastOf({ build: "a", runs: {} }, "new"), null);
  assert.deepEqual(read(JSON.stringify({ build: "a", runs: { "gpu new": made } })), one);
  assert.equal(read(JSON.stringify({ build: "a", runs: { "gl new": made } })), null);
  assert.deepEqual(read(JSON.stringify(two)), two);
  for (const bad of [null, "", "{", "[]", '{"build":"a","runs":{"gl new":[1,2]}}']) assert.equal(read(bad), null);
});
test("it says no number that it does not know", () => {
  assert.equal(told(null, true, false), "The first time takes the longest");
  assert.equal(told(null, true, true), "New version, so this takes longer");
  assert.equal(told(8, false, true), "About 8 seconds left");
  assert.equal(told(8, true, true), "New version. About 8 seconds left");
  assert.equal(told(1, true, true), "Almost there");
});
