import assert from "node:assert/strict";
import { test } from "node:test";
import { NONE, shelf } from "./ink.ts";

const drawn: [string, number][] = [], fresh = (size: number) => { drawn.length = 0; return shelf(size, (word, slot) => { drawn.push([word, slot]); }); };
test("a name keeps its place and is written once", () => {
  const s = fresh(3);
  for (let k = 0; k < 4; k += 1) { s.next(); assert.equal(s.slot("Bank Street"), 0); }
  assert.deepEqual(drawn, [["Bank Street", 0]]);
});
test("two names seen at the same time never share a place", () => {
  const s = fresh(3);
  for (const street of ["A", "B", "C", "D", "E", "F"]) { s.next(); const seen = ["Bank", street].map(s.slot); assert.equal(new Set(seen).size, 2); assert.ok(!seen.includes(NONE)); }
});
test("a full sheet leaves a new name blank and keeps the names in view", () => {
  const s = fresh(2);
  s.next();
  assert.deepEqual(["A", "B", "C", "A", ""].map(s.slot), [0, 1, NONE, 0, NONE]);
});
