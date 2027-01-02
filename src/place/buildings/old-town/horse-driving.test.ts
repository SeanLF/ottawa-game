import assert from "node:assert/strict";
import { test } from "node:test";
import { bends, driven } from "./horse-driving.ts";
import rules from "./trams.json" with { type: "json" };

const run = (
  v: number,
  wish: number,
  free: number,
  seconds: number,
  by: "electric" | "horse" = "electric",
): { v: number; far: number } => {
  let far = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    v = driven(v, wish, rules[by].drive, free - far, 1 / 60);
    far += v / 60;
  }
  return { v, far };
};
test("he drives it faster, lets it roll and brakes it to a stand", () => {
  for (const by of ["electric", "horse"] as const) {
    const fast = run(0, 1, Infinity, 30, by).v;
    assert.ok(fast > rules[by].drive.top * 0.8 && fast <= rules[by].drive.top);
    assert.ok(run(fast, 0, Infinity, 3, by).v > fast * 0.6);
    assert.equal(run(fast, -1, Infinity, 8, by).v, 0);
  }
});
test("it never drives into what stands on the rails, however hard he pushes", () =>
  assert.ok(run(0, 1, 60, 60).far <= 60.2));
test("it slows for a corner and not for a straight street", () =>
  assert.ok(bends(Math.PI / 2, 12) < 5 && bends(0.01, 12) > 30));
