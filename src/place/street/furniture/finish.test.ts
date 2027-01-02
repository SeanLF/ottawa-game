import assert from "node:assert/strict";
import { test } from "node:test";
import { box } from "../../../base/drawing/shape.ts";
import { alphaOf, finished, finishOf, MARKS } from "./finish.ts";
import { painted, WOOD } from "./shape-primitives.ts";

const lookOf = (alpha: number): number => Math.floor((alpha * 255) / 16 + 0.02),
  markOf = (alpha: number): number => Math.round(alpha * 255) % 16;
test("a colour of the table is known, also when the bake moved it by one step, and others stay paint", () => {
  assert.equal(finishOf(0x5d / 255, 0x4a / 255, 0x36 / 255), "bronze");
  assert.equal(finishOf(0x8c / 255, 0x93 / 255, 0x95 / 255), "steel");
  assert.equal(finishOf(0.9, 0.1, 0.1), "paint");
});
test("a finish never changes the look number, and only plain paint gets one", () => {
  for (const finish of Object.keys(MARKS) as (keyof typeof MARKS)[])
    for (const look of [0, 1, 6, 13]) assert.equal(lookOf(alphaOf(look, finish)), look);
  const dye = finished(
    new Float32Array([0x8c / 255, 0x93 / 255, 0x95 / 255, alphaOf(0), 0.5, 0.5, 0.5, alphaOf(WOOD)]),
  );
  assert.equal(markOf(dye[3]), MARKS.steel);
  assert.equal(markOf(dye[7]), MARKS.paint);
});
test("pieces made in code get their finish too", () => {
  const dye = painted(box([1, 1, 1], { at: [0, 0, 0] }), "#54443a").getAttribute("dye");
  assert.equal(markOf(dye.getW(0)), MARKS.bronze);
});
