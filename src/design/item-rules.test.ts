import assert from "node:assert/strict";
import { test } from "node:test";
import type { Kind } from "./item-kind.ts";
import rules from "./item-rules.json" with { type: "json" };
import { kindTop, missingSolid } from "./item-rules.ts";

test("the top uses the highest variant and applies the part's lift and kind's scale once", () => {
  const kind: Pick<Kind, "size" | "looks"> = {
    size: [0.6, 2],
    looks: [{ parts: [["seat"]] }, { parts: [["roof", 0, 0, 2]] }],
  };
  assert.equal(
    kindTop(kind, (name) => (name === "seat" ? 0.8 : 0.2)),
    4.4,
  );
});

test("collision is required strictly above the step even for a kind marked low", () => {
  const limit = rules.collisionAbove,
    low = { solid: [], low: true };
  assert.equal(missingSolid({ solid: [] }, limit, limit), false);
  assert.equal(missingSolid({ solid: [] }, limit + 0.01, limit), true);
  assert.equal(missingSolid(low, limit + 0.01, limit), true);
  assert.equal(missingSolid({ solid: [[0, 0, 0.2]] }, limit + 0.01, limit), false);
});

test("the collision exception count can only shrink", () => {
  const names = Object.values(rules.collision).flatMap(Object.keys);
  assert.ok(names.length <= 15, names.join(", "));
});
