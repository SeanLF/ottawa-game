import assert from "node:assert/strict";
import { test } from "node:test";
import { paceOf, walkOf } from "./zombie-sorts.ts";

test("a walk is drawn by its weight", () => {
  const acts = { shuffles: 3, stalks: 2 };
  assert.equal(walkOf({ acts }, 0), "shuffles");
  assert.equal(walkOf({ acts }, 0.59), "shuffles");
  assert.equal(walkOf({ acts }, 0.6), "stalks");
  assert.equal(walkOf({ acts }, 1), "shuffles");
});
test("the pace differs by 15 percent either way", () => {
  assert.equal(paceOf(2, 3, 0.5), 6);
  assert.ok(Math.abs(paceOf(1, 1, 0) - 0.85) < 1e-9);
});
