import assert from "node:assert/strict";
import { test } from "node:test";
import { KINDS, skirtOf } from "./tree-kinds.ts";

test("only spruce is thick down to the ground, and its skirt follows the drawn crown", () => {
  for (const [k, kind] of KINDS.entries()) assert.equal(skirtOf(k, 12, 3) > 0, kind === "spruce", kind);
  const spruce = KINDS.indexOf("spruce");
  assert.equal(skirtOf(spruce, 12, 3), 3);
  assert.ok(skirtOf(spruce, 12, 9) < 4.2 && skirtOf(spruce, 12, 0.2) > 2.4);
});
