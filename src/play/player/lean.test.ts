import assert from "node:assert/strict";
import { test } from "node:test";
import { leant, type Way } from "./lean.ts";

const DT = 1 / 120,
  on = (speed: number, way: number): Way => ({ x: speed * Math.cos(way), y: speed * Math.sin(way) });
test("he leans ahead when he speeds up and back when he brakes", () => {
  assert.ok(leant(on(1, 0), on(1 + 7 * DT, 0), DT).x > 0.15);
  assert.ok(leant(on(5, 0), on(5 - 9 * DT, 0), DT).x < -0.15);
});
test("he leans into a bend and stands upright at an even pace", () => {
  const { x, y } = leant(on(5, 0), on(5, 1.5 * DT), DT);
  assert.ok(y > 0.15 && Math.abs(x) < 0.01);
  assert.deepEqual(leant(on(12, 1), on(12, 1), DT), { x: 0, y: 0 });
});
test("a wall that stops him at once does not throw him over", () => {
  const { x, y } = leant(on(12, 0.4), on(0, 0), DT);
  assert.ok(Math.abs(Math.hypot(x, y) - 0.22) < 1e-9);
  assert.deepEqual(leant(on(5, 0), on(0, 0), 0), { x: 0, y: 0 });
});
