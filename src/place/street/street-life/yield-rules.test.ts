import assert from "node:assert/strict";
import { test } from "node:test";
import traffic from "../../../life/traffic/traffic.json" with { type: "json" };
import { heeds, rounds } from "./yield-rules.ts";

test("a horse sees whoever stands in the road, early enough to stop", () => {
  const v = traffic.carts.pace * 1.2,
    view = 7 + v * 2.6;
  for (let luck = 0; luck < 1; luck += 0.05)
    for (let toss = 0; toss < 1; toss += 0.1)
      assert.ok(v * heeds(true, luck, toss) + (v * v) / (2 * traffic.carts.brake) + traffic.carts.gap < view);
});
test("some drivers of cars see him late or never", () => {
  assert.equal(heeds(false, 0.05, 0.5), Infinity);
  assert.ok(heeds(false, 0.5, 0) >= 0.45);
});
test("a horse goes round him when he stays, a car only after a shot", () =>
  assert.deepEqual(
    [rounds(false, true, true), rounds(false, true, false), rounds(false, false, true), rounds(true, false, false)],
    [true, false, false, true],
  ));
