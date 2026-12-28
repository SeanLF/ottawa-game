import assert from "node:assert/strict";
import test from "node:test";
import law from "./law.json" with { type: "json" };
import { table as life } from "../life/rules.ts";

test("paint is a small offence that never costs years", () => {
  assert.equal(law.gives.splat.leaves, 1);
  assert.ok(law.gives.splat.fine < law.gives.blow.fine);
  assert.ok(!("splat" in life.years));
});
