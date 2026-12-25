import assert from "node:assert/strict";
import { test } from "node:test";
import { floorsOf, riseOf } from "./approach.ts";
import { type Blueprint, placed } from "./blueprint.ts";
import { HALLS } from "./halls.ts";

const STEP = 0.1, HOP = 0.1;
for (const h of HALLS.filter((one) => one.approach)) {
  const { floors } = h.approach as NonNullable<Blueprint["approach"]>, highest = (x: number, y: number): number | null => floors.filter(({ box: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1).reduce<number | null>((top, f) => Math.max(top ?? -Infinity, riseOf(f, x, y)), null);
  test(`${h.name}: he walks up to the door without a hop`, () => {
    let last = highest(0, 0);
    assert.ok(last !== null && Math.abs(last) < 0.02, "the door stands over the landing");
    for (let y = 0; y > floors.reduce((low, f) => Math.min(low, f.box[1]), 0) + STEP; y -= STEP) for (const x of [-1.5, 0, 1.5]) { const z = highest(x, y); assert.ok(z !== null, `a hole at ${x}, ${y.toFixed(1)}`); if (x === 0) { assert.ok(Math.abs(z - (last as number)) < HOP, `a hop at ${y.toFixed(1)}`); last = z; } }
  });
  test(`${h.name}: the city finds the same height in the grid of a floor as in its data`, () => {
    const { page } = placed(h);
    for (const [k, { grid: { x: x0, y: y0, n, z }, rings: [ring] }] of floorsOf(h).entries()) {
      const { box: [ax, ay, bx, by] } = floors[k];
      for (const [x, y] of [[ax, ay], [bx, by], [(ax + bx) / 2, (ay + by) / 2]]) {
        const [px, py] = page([x, y]), u = (px - x0 - 0.5) / 2, v = (py - y0 - 0.5) / 2, i = Math.floor(u), j = Math.floor(v), at = (a: number, b: number): number => z[b * n + a], got = (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
        assert.ok(u >= 0 && v >= 0 && i + 1 < n && (j + 1) * n + i + 1 < z.length, "the grid is too small");
        assert.ok(Math.abs(got - h.street - riseOf(floors[k], x, y)) < 0.02);
      }
      assert.deepEqual(ring[0], ring[ring.length - 1]);
    }
  });
}
