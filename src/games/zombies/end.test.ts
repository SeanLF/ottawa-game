import assert from "node:assert/strict";
import { test } from "node:test";
import { better, type Best, falls, minutes } from "./end.ts";
import { rate } from "../tempo.ts";

const ages = Array.from({ length: 400 }, (_, k) => k / 100);
test("his fall starts from where he stands, ends near the ground and never goes through it", () => {
  assert.deepEqual([falls(0).high, falls(0).roll, falls(0).tilt], [1, 0, 0]);
  for (const t of ages) assert.ok(falls(t).high > 0.1 && falls(t).high <= 1);
  assert.ok(falls(3).high < 0.17);
});
test("the view never jumps while he falls", () => {
  for (const t of ages) for (const k of ["high", "roll", "tilt"] as const) assert.ok(Math.abs(falls(t + 0.01)[k] - falls(t)[k]) < 0.06, `${k} at ${t}`);
});
test("he can start again in less than three seconds, and not before he lies there", () => {
  assert.equal(falls(3).card, true);
  for (const t of ages) if (falls(t).card) assert.ok(falls(t).high < 0.25);
});
test("the longer round is the better one, whichever came first", () => {
  const long: Best = { lasts: 90, hits: 2 }, many: Best = { lasts: 60, hits: 30 };
  assert.deepEqual([better(null, many), better(many, long), better(long, many), better(long, { lasts: 90, hits: 5 })], [many, long, long, { lasts: 90, hits: 5 }]);
});
test("a time reads as minutes and two digits of seconds", () => { assert.deepEqual([0, 9.9, 60, 754].map(minutes), ["0:00", "0:09", "1:00", "12:34"]); });
test("the clock never stands still or runs backwards, and always comes back to its own pace", () => {
  const own = { stops: 1, until: 2, share: 0.3 };
  for (const t of ages) { assert.ok(rate(t, own) > 0 && rate(t, own) <= 1); }
  assert.equal(rate(3, own), 1);
  assert.equal(rate(1.5, own), 0.3);
});
