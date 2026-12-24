import assert from "node:assert/strict";
import { test } from "node:test";
import { berth, due, hold } from "./plough.ts";
import { AIM } from "./season.ts";
import rules from "./traffic.json" with { type: "json" };

test("ploughs are out only when snow lies, and never in the car-free city", () => {
  for (const [season, [snow]] of Object.entries(AIM)) {
    assert.equal(due(rules.ploughs, snow, true) > 0, season === "winter", season);
    assert.equal(due(rules.ploughs, snow, false), 0, `${season}, solarpunk`);
  }
  assert.equal(due(rules.ploughs, 0.3, true), 0, "half melted");
});
test("a gang spreads from the kerb and never leaves the road", () => {
  assert.deepEqual([0, 1, 2].map((k) => berth(3, k)), [2, 1, 0]);
  assert.equal(berth(1, 2), 0);
});
test("a plough that runs up to the one ahead slows, one left behind hurries", () => {
  const { stagger } = rules.ploughs;
  assert.ok(hold(stagger * 0.4, stagger) < 1 && hold(stagger, stagger) === 1 && hold(stagger * 2, stagger) > 1);
  assert.ok(hold(-3, stagger) > 0.5, "one that got past its leader must not stop in front of it");
});
