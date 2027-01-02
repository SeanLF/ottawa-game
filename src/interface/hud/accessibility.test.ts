import assert from "node:assert/strict";
import { test } from "node:test";
import { COLOURS, shape } from "../../base/contracts/ease.ts";
import { ease } from "../../base/core/accessibility-settings.ts";
import { seen, shift } from "../../place/colour-vision/colour-filters.ts";

const add = (colours: (typeof COLOURS)[number], rgb: readonly number[]) => {
  const m = shift(colours);
  return rgb.map((v, r) => v + rgb.reduce((sum, c, k) => sum + m[r * 3 + k] * c, 0));
};
test("usual eyes get the picture as it is", () => {
  assert.deepEqual(add("usual", [0.8, 0.3, 0.1]), [0.8, 0.3, 0.1]);
});
test("grey, snow and night stay without a tint for everybody", () => {
  for (const colours of COLOURS)
    for (const v of [0.05, 0.5, 1])
      for (const c of add(colours, [v, v, v])) assert.ok(Math.abs(c - v) < 0.002, `${colours} ${v} became ${c}`);
});
test("what looks alike to such an eye looks less alike with its setting", () => {
  const through = (colours: "protan" | "deutan" | "tritan", rgb: readonly number[]) =>
    [0, 1, 2].map((r) =>
      Math.sqrt(
        Math.min(
          1,
          Math.max(
            0,
            rgb.reduce((sum, c, k) => sum + seen[colours][r * 3 + k] * Math.min(1, Math.max(0, c)), 0),
          ),
        ),
      ),
    );
  const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, k) => v - b[k])),
    light = [
      [0.8, 0.05, 0.03],
      [0.05, 0.55, 0.2],
    ],
    leaves = [
      [0.8, 0.02, 0.02],
      [0.15, 0.25, 0.05],
    ],
    waters = [
      [0.05, 0.2, 0.6],
      [0.05, 0.45, 0.2],
    ];
  for (const [colours, pairs] of [
    ["protan", [light, leaves]],
    ["deutan", [light, leaves]],
    ["tritan", [waters]],
  ] as const)
    for (const [a, b] of pairs) {
      const before = apart(through(colours, a), through(colours, b)),
        after = apart(through(colours, add(colours, a)), through(colours, add(colours, b)));
      assert.ok(after > before * 1.25, `${colours} ${a}: ${before} became ${after}`);
    }
});
test("every step of the size slider is a size the page takes", () => {
  for (let k = 9; k <= 16; k++) {
    ease.set({ size: 0.9 + (k - 9) * 0.1 });
    assert.ok(Math.abs(ease.get().size - k / 10) < 1e-6, `${k / 10}`);
  }
  ease.set({ size: 3 });
  assert.ok(ease.get().size <= 1.6);
});
test("old ease settings keep their volumes and gain the new sound defaults", () => {
  const { loud, music, mute, voices } = shape.parse(JSON.parse('{"loud":0.4,"music":0.8}'));
  assert.deepEqual({ loud, music, mute, voices }, { loud: 0.4, music: 0.8, mute: false, voices: 1 });
});
