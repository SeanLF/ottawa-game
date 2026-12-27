import assert from "node:assert/strict";
import { test } from "node:test";
import moods from "../sky/light.json" with { type: "json" };
import type { Rgb } from "../sky/light";
import { heavens, luma, widen } from "./tone.ts";

const spots = (light: number, open = 255) =>
  Array.from({ length: 32 }, () => [Math.round((light / 4) * 255), open, 0, 255]).flat();
test("open ground gets the whole of the stated sky light at every hour, and never less than the fill light it replaces", () => {
  for (const m of moods) {
    const { top, haze, mean, flat } = heavens(
      m as unknown as { top: Rgb; haze: Rgb; sky: Rgb; fill: number; mirror: number; night: number },
    );
    assert.ok(Math.abs(luma(top) * 0.55 + luma(haze) * 0.45 - mean) < 1e-6, `sun at ${m.up}`);
    assert.ok(mean > flat && flat >= (luma(m.sky) * m.fill) / Math.PI, `sun at ${m.up}`);
    assert.ok([...top, ...haze].every((v) => v >= 0));
  }
});
test("the eye opens in a dark street, stays put in the open and never runs away", () => {
  assert.ok(Math.abs(widen(spots(1), 1, 1) - 1.15) < 0.01);
  assert.ok(widen(spots(0.25), 1, 1) > widen(spots(0.5), 1, 1) && widen(spots(0.5), 1, 1) > 1.4);
  assert.equal(widen(spots(0), 1, 1), 3);
  assert.equal(widen(spots(4), 0.1, 1), 0.6);
});
test("a view full of walls says nothing about the light, so the eye stays put", () => {
  assert.equal(widen(spots(0.1, 0), 1, 1), 1);
});
test("shade with a third of the sky ends up brighter than the flat light it replaces, sunny or overcast", () => {
  for (const m of moods.filter((row) => row.up >= 7))
    for (const sun of [(m.power / Math.PI) * 0.6, 0.05]) {
      const { mean, flat } = heavens(m as unknown as Parameters<typeof heavens>[0]),
        shade = mean * Math.sqrt(1 / 3),
        ground = flat + sun;
      assert.ok(shade * widen(spots(shade), ground, sun / ground) > flat, `sun at ${m.up}`);
    }
});
test("without sun the eye opens a little more, as a photographer does under cloud", () => {
  assert.ok(widen(spots(0.5), 0.5, 0.05) > widen(spots(0.5), 0.5, 0.6) * 1.1);
});
