import assert from "node:assert/strict";
import { test } from "node:test";
import place from "./airport.json" with { type: "json" };
import { jetbridge } from "./jetbridge.ts";
import { sheet } from "./mesh-sheet.ts";

const made = (row: number[], gate: number, fine: boolean) => {
  const s = sheet(row[0], row[1]);
  jetbridge(s, row, gate, fine);
  return s.heap.solid;
};

test("a bridge keeps within its triangles, near and far", () => {
  place.bridges.forEach((row, k) => {
    const near = made(row, k + 1, true).index.length / 3,
      far = made(row, k + 1, false).index.length / 3;
    assert.ok(near > 1000 && near <= 6000, `near ${near}`);
    assert.ok(far > 50 && far <= 300, `far ${far}`);
  });
});
test("it runs from the building to the measured end, no higher than measured, and stands on the ground", () => {
  place.bridges.forEach((row, k) => {
    const [x0, y0, x1, y1, top] = row,
      { at } = made(row, k + 1, true),
      ahead: number[] = [],
      high: number[] = [],
      long = Math.hypot(x1 - x0, y1 - y0);
    for (let i = 0; i < at.length; i += 3) {
      ahead.push((at[i] * (x1 - x0) - at[i + 2] * (y1 - y0)) / long);
      high.push(at[i + 1]);
    }
    assert.ok(Math.max(...ahead) > long + 1 && Math.max(...ahead) < long + 4.5, "the cab ends where it did");
    assert.ok(Math.max(...high) <= top + 0.9, `height ${Math.max(...high)} ${top}`);
    assert.ok(Math.min(...high) < 0.1, "on the ground");
  });
});
