import assert from "node:assert/strict";
import { test } from "node:test";
import { FORM, KINDS, SHAPES, skirtOf } from "./kinds.ts";

test("only spruce is thick down to the ground, and its skirt follows the drawn crown", () => {
  for (const [k, kind] of KINDS.entries()) assert.equal(skirtOf(k, 12, 3) > 0, kind === "spruce", kind);
  const spruce = KINDS.indexOf("spruce");
  assert.equal(skirtOf(spruce, 12, 3), 3);
  assert.ok(skirtOf(spruce, 12, 9) < 4.2 && skirtOf(spruce, 12, 0.2) > 2.4);
});

test("every kind has one of the four shapes, and the kind that lends a shape wears it", () => {
  assert.deepEqual(Object.keys(FORM).sort(), [...KINDS].sort());
  for (const [shape, kind] of Object.entries(SHAPES)) assert.equal(FORM[kind].shape, shape);
  for (const { shape } of Object.values(FORM)) assert.ok(shape in SHAPES, shape);
});
