import assert from "node:assert/strict";
import { test } from "node:test";
import { deep, fast, mayEnter, mayLeave, patience } from "./swim.ts";

test("water is shallow at the bank and reaches full depth a little way in", () => {
  assert.equal(deep(1.75, 0), 0);
  assert.ok(deep(1.75, 1.4) > deep(1.75, 0.3));
  assert.equal(deep(1.75, 1.4), deep(1.75, 20));
  assert.ok(deep(1.75, 1.4) > 1);
});
test("a larger swimmer moves faster, and waiting to leave the water is a short pause", () => {
  assert.ok(fast(1.2) > fast(1));
  assert.ok(fast(1) > 0 && patience > 0 && patience < 2);
});
test("he may step into water only at ground level or with a leap, and once in he stays in", () => {
  assert.equal(mayEnter(false, true, 0, 1), false);
  assert.equal(mayEnter(false, true, 1.2, 1), true);
  assert.equal(mayEnter(true, true, 0, 1), true);
  assert.equal(mayEnter(false, false, 0, 1), true);
});
test("from deep water he finds the nearest dry bank a step in from the edge", () => {
  const river = (x: number): boolean => Math.abs(x) < 100,
    spot = mayLeave(river, (x) => !river(x), 60, 0);
  assert.ok(spot);
  assert.ok(spot[0] > 101 && spot[0] < 112);
});
