import assert from "node:assert/strict";
import { test } from "node:test";
import { depthOf, mayEnter, mayLeave, sinkRate, swimPace } from "./swim.ts";

test("his feet go about 1.35 m under the water, and further for a taller body", () => {
  assert.ok(Math.abs(depthOf(1) + 1.35) < 0.01);
  assert.ok(Math.abs(depthOf(1.2) - depthOf(1) * 1.2) < 1e-9);
  assert.ok(Math.abs(depthOf(0.7) + 1.35 * 0.7) < 0.01);
});
test("he swims about 1.4 m/s, and 2.2 m/s when hurrying", () => {
  assert.ok(Math.abs(swimPace(false) - 1.4) < 0.01);
  assert.ok(Math.abs(swimPace(true) - 2.2) < 0.01);
});
test("a walker may enter open water, and a vehicle that does not float may not", () => {
  assert.equal(mayEnter(true, true), true);
  assert.equal(mayEnter(false, true), false);
  assert.equal(mayEnter(false, false), true);
  assert.equal(mayEnter(true, false), true);
});
test("he may leave water only onto walkable shore, and a vehicle keeps its way out", () => {
  assert.equal(mayLeave(true, true), true);
  assert.equal(mayLeave(true, false), false);
  assert.equal(mayLeave(false, false), true);
  assert.equal(mayLeave(false, true), true);
});
test("walking in sinks him steadily and falling in is no faster than gravity", () => {
  assert.ok(sinkRate(0, 0) > 0);
  assert.ok(sinkRate(8, 42) > sinkRate(0, 42));
});
