import assert from "node:assert/strict";
import { test } from "node:test";
import { laidAt, layGrid } from "../city/laid.ts";
import { along, ARCHES, cliff, CLIFF_DECKS, CLIFF_EDGES, PARK, YARD } from "./cliff.mjs";
import { sheet } from "./sheet.mjs";

const drawn = (fine: boolean): { at: number[]; index: number[] } => {
  const s = sheet(0, 0);
  cliff(s, 0, 0, fine);
  return s.heap.solid;
};
/** The corners of a model as places on the map: east, north, height. */
const corners = (at: number[]): number[][] =>
  Array.from({ length: at.length / 3 }, (_, k) => [at[k * 3], -at[k * 3 + 2], at[k * 3 + 1]]);
test("both models are whole and light enough", () => {
  for (const [fine, most] of [
    [true, 25000],
    [false, 5000],
  ] as const) {
    const { at, index } = drawn(fine);
    assert.ok(at.every(Number.isFinite));
    assert.ok(index.length / 3 < most, `${index.length / 3}`);
  }
});
test("the park is as high as the plateau and the yard lies at the foot of the curtain, but not in the 1890s", () => {
  const n = 65,
    slope = new Float32Array(n * n).fill(56),
    spot = ([x, y]: number[], style: string): number => {
      const i = Math.floor(x / 128) * 128,
        j = Math.floor(y / 128) * 128;
      return layGrid(slope, n, i, j, style)[Math.round((y - j) / 2) * n + Math.round((x - i) / 2)];
    };
  for (const style of ["today", "solarpunk", "cyberpunk"]) {
    assert.ok(Math.abs(spot(along(50, -30), style) - PARK) < 0.15);
    assert.ok(Math.abs(spot(along(50, 4), style) - YARD) < 0.01);
  }
  assert.equal(laidAt(...(along(50, 4) as [number, number]), "old"), undefined);
});
test("nobody walks off the terrace towards the river", () => {
  const rails = Array.from({ length: CLIFF_EDGES.length / 8 }, (_, k) => CLIFF_EDGES.slice(k * 8, k * 8 + 8)).filter(
    (e) => e[6] === PARK,
  );
  const off = ([x, y]: number[], [ax, ay, bx, by]: number[]): number => {
    const l = (bx - ax) ** 2 + (by - ay) ** 2,
      t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
    return Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y);
  };
  for (const [x, y] of CLIFF_DECKS[0].rings[0]) {
    const [u, v] = [(x + 867) * 0.8988 + (y - 104.6) * 0.4384, (x + 867) * -0.4384 + (y - 104.6) * 0.8988];
    if (u > 6 && u < 104 && v > -8) assert.ok(Math.min(...rails.map((e) => off([x, y], e))) < 0.3, `${u} ${v}`);
  }
});
test("the service road finds its arches open", () => {
  const { at } = drawn(true);
  for (const [u, , high] of ARCHES) {
    const [x, y] = along(u, 0),
      low = corners(at)
        .filter((p) => {
          const [e, n] = [p[0], p[1]];
          return (
            Math.abs((e - x) * 0.8988 + (n - y) * 0.4384) < 1 && Math.abs((e - x) * -0.4384 + (n - y) * 0.8988) < 2.3
          );
        })
        .map((p) => p[2])
        .filter((z) => z > YARD + 0.2);
    assert.ok(low.length > 4);
    assert.ok(Math.min(...low) > YARD + high - 0.8, `${u}: ${Math.min(...low)}`);
  }
});
