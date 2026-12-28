import assert from "node:assert/strict";
import { test } from "node:test";
import glyphs from "./glyphs.json" with { type: "json" };

const EIGHT = 127,
  bits = (n: number): number => [...n.toString(2)].filter((b) => b === "1").length;
test("the countdown can show ten different digits, and 8 lights every stroke", () => {
  assert.equal(new Set(glyphs.digits).size, 10);
  assert.equal(glyphs.digits[8], EIGHT);
  assert.equal(bits(EIGHT), glyphs.strokes.length);
  assert.equal(bits(glyphs.digits[1]), 2);
});
