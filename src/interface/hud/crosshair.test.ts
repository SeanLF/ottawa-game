import assert from "node:assert/strict";
import test from "node:test";
import { strays } from "./crosshair.ts";

test("the mark opens as far as a shot may stray, whatever the lens", () => {
  assert.ok(Math.abs(strays(Math.PI / 6, 60, 100) - 50) < 1e-9);
  assert.ok(strays(0.03, 40, 900) > strays(0.03, 70, 900));
  assert.equal(strays(0, 70, 900), 4);
  assert.equal(strays(1.2, 40, 900), 90);
});
