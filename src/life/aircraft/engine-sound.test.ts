import assert from "node:assert/strict";
import { test } from "node:test";
import { quiet } from "./distance-volume.ts";

test("a plane is silent far away, soft above him, and never loud", () => {
  assert.equal(quiet(2600), 0);
  assert.ok(quiet(1200) < quiet(300));
  assert.ok(quiet(0) <= 0.05);
});
