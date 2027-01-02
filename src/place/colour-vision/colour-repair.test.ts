import assert from "node:assert/strict";
import { test } from "node:test";
import { real, repaired } from "./colour-repair.ts";

const hue = (colour: string): number => {
  const h = colour.slice(1),
    r = Number.parseInt(h.slice(0, 2), 16) / 255,
    g = Number.parseInt(h.slice(2, 4), 16) / 255,
    b = Number.parseInt(h.slice(4, 6), 16) / 255,
    max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  if (max === min) return -1;
  const d = max - min;
  return max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
};
test("natural and painted colours are real", () => {
  for (const colour of ["#8d695b", "#c9c2b0", "#2f5a6b", "#b4b8bb", "#3f6b36", "#c4232c", "#a5131b"])
    assert.equal(real(colour), true, colour);
});
test("too black, too white and bright saturated colours are not real", () => {
  for (const colour of ["#101214", "#000000", "#f2f2ee", "#ffffff", "#ff0000", "#20ff60"])
    assert.equal(real(colour), false, colour);
});
test("a repair keeps the hue and lands inside the rule with the smallest shift", () => {
  for (const colour of ["#000000", "#101214", "#f2f2ee", "#ffffff", "#ff0000", "#20ff60", "#f3f5f7"]) {
    const after = repaired(colour);
    assert.equal(real(after), true, `${colour} -> ${after}`);
    const before = hue(colour);
    if (before >= 0) {
      const gap = Math.abs(hue(after) - before);
      assert.ok(Math.min(gap, 1 - gap) < 0.01, `${colour} -> ${after}`);
    }
  }
  assert.equal(repaired("#8d695b"), "#8d695b");
  assert.equal(repaired("#000000"), "#313131");
  assert.equal(repaired("#ffffff"), "#ededed");
  assert.equal(repaired("#ff0000"), "#cc0000");
  assert.equal(repaired("#12172f"), "#2e303a");
  assert.equal(repaired("#e79a12"), "#e1a02d");
  assert.equal(real("#eeeeee"), false);
  assert.equal(real("#cd0000"), false);
});
