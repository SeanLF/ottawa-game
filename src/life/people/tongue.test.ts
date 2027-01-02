import assert from "node:assert/strict";
import { test } from "node:test";
import { lasts, type Line, talking } from "./tongue.ts";

const he = { own: 7, x: 10, y: 10 },
  line: Line = { ...he, until: 5 };
test("only the one who says the line moves his mouth, until it is said", () => {
  assert.equal(talking(3, he, false, line), 1);
  assert.equal(talking(5, he, false, line), 0);
  assert.equal(talking(3, { ...he, own: 8 }, false, line), 0);
});
test("somebody else with the same number, far away, says nothing", () => {
  assert.equal(talking(3, { ...he, x: 60 }, false, line), 0);
});
test("a longer line takes longer", () => {
  assert.ok(lasts("What a hat, where did you get it?") > lasts("Hello!"));
});
test("in a chat he speaks most of the time and rests between, and never starts with an open mouth", () => {
  const all = Array.from({ length: 6000 }, (_, k) => talking(k * 0.02, he, true, null)),
    open = all.filter((v) => v > 0.5).length / all.length;
  assert.ok(open > 0.4 && open < 0.9, String(open));
  for (let k = 1; k < all.length; k += 1) assert.ok(Math.abs(all[k] - all[k - 1]) < 0.25);
});
