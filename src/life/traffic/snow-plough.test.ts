import assert from "node:assert/strict";
import { test } from "node:test";
import { months } from "../../base/core/calendar.ts";
import { berth, due, hold } from "./snow-plough.ts";
import rules from "./traffic.json" with { type: "json" };

test("ploughs are out only when snow lies, and never in the car-free city", () => {
  for (const { name, season, snow } of months) {
    assert.equal(due(rules.ploughs, snow, true) > 0, season === "winter", name);
    assert.equal(due(rules.ploughs, snow, false), 0, `${name}, solarpunk`);
  }
  assert.equal(due(rules.ploughs, 0.3, true), 0, "half melted");
});
test("a gang spreads from the kerb and never leaves the road", () => {
  assert.deepEqual(
    [0, 1, 2].map((k) => berth(3, k)),
    [2, 1, 0],
  );
  assert.equal(berth(1, 2), 0);
});
test("a plough that runs up to the one ahead slows, one left behind hurries", () => {
  const { stagger, apart } = rules.ploughs;
  assert.ok(
    hold(stagger * 0.7, stagger, apart) < 1 &&
      hold(stagger, stagger, apart) === 1 &&
      hold(stagger * 2, stagger, apart) > 1,
  );
  assert.equal(hold(apart, stagger, apart), 0, "at a red light it stops before its blade reaches the next one");
});
