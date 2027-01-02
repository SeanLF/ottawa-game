import assert from "node:assert/strict";
import { test } from "node:test";
import { diamond, fit, marks, type Place, type Sport } from "./pitch-lines.ts";
import table from "./places.json" with { type: "json" };

const of = (sport: Sport, size: [number, number], half?: true): Place => ({
  sport,
  at: [0, 0],
  turn: 0,
  size,
  ...(half ? { half } : {}),
});
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const round = (p: Place, x: number, y: number, r: number) =>
  marks(p).some(({ at }) => at.length > 8 && at.every(([u, v]) => near(Math.hypot(u - x, v - y), r)));
const has = (p: Place, ...at: [number, number][]) =>
  marks(p).some((s) => at.every(([x, y]) => s.at.some(([u, v]) => near(u, x) && near(v, y))));
test("every line lies inside its place", () => {
  for (const p of table.places as unknown as Place[]) {
    if (p.sport === "baseball" || p.sport === "softball") {
      const { home, reach } = diamond(p);
      assert.ok(reach <= Math.min(...p.size) - 1 && home > 0);
      continue;
    }
    for (const { at, wide } of marks(p))
      for (const [u, v] of at)
        assert.ok(
          Math.abs(u) + wide / 2 <= p.size[0] / 2 + 1e-6 && Math.abs(v) + wide / 2 <= p.size[1] / 2 + 1e-6,
          `${p.sport} at ${p.at}: ${u} ${v} of ${p.size}`,
        );
  }
});
test("a full basketball court has its circle, keys and arcs at real measures", () => {
  const p = of("basketball", [32, 19]);
  assert.deepEqual(fit(p), [28, 15]);
  assert.ok(round(p, 0, 0, 1.8));
  assert.ok(has(p, [14, 2.45], [8.2, 2.45], [8.2, -2.45], [14, -2.45]));
  assert.ok(marks(p).some(({ at }) => at.some(([u, v]) => near(u, 14 - 1.575 - 6.75) && near(v, 0))));
});
test("a half court keeps its proportions when it must shrink", () => {
  const [l, w] = fit(of("basketball", [9, 12], true));
  assert.ok(near(l / w, 14 / 15) && l <= 7 && w <= 10);
});
test("a full soccer pitch has its areas and centre circle at real size", () => {
  const p = of("soccer", [110, 72]);
  assert.deepEqual(fit(p), [105, 68]);
  assert.ok(round(p, 0, 0, 9.15));
  assert.ok(has(p, [52.5, 20.16], [36, 20.16], [36, -20.16], [52.5, -20.16]));
  assert.ok(has(p, [52.5, 9.16], [47, 9.16], [47, -9.16]));
});
test("a football field has a line each ten yards", () => {
  const p = of("football", [110, 70]);
  for (let k = 1; k < 11; k += 1)
    assert.ok(has(p, [-50.3 + (100.6 * k) / 11, -29.7], [-50.3 + (100.6 * k) / 11, 29.7]), `${k}`);
});
test("bases are as far apart as the game asks", () => {
  assert.equal(diamond(of("baseball", [90, 90])).base, 27.4);
  assert.equal(diamond(of("softball", [70, 70])).base, 18.3);
});
