import assert from "node:assert/strict";
import test from "node:test";
import type { Side } from "../houses/outline.ts";
import { NARROW, plotsOf, seedAt, split, WIDE } from "./plots.ts";

const box = (w: number, d: number): Side[] => ([[0, 0], [w, 0], [w, d], [0, d]] as const).map((a, k, all) => ({ a, b: all[(k + 1) % 4], foot: 0 }));

test("a front is filled exactly by plots of 5 to 9 m", () => {
  for (let long = 10; long < 90; long += 0.7) for (const seed of [0, 17, 133]) {
    const widths = split(long, seed);
    assert.ok(Math.abs(widths.reduce((s, w) => s + w, 0) - long) < 1e-6);
    assert.ok(widths.every((w) => w >= NARROW - 1e-6 && w <= WIDE + 1e-6), `${long}: ${widths}`);
  }
});
test("a front too short for two plots stays one house, a sliver none", () => { assert.deepEqual(split(7.5, 3), [7.5]); assert.deepEqual(split(2, 3), []); });
test("at a street corner the second row starts behind the first house", () => {
  const plots = plotsOf(box(30, 40), [true, true, false, false], 10), first = plots.filter((p) => p.ux === 1), second = plots.filter((p) => p.uy === 1);
  assert.ok(first.at(-1)?.end && first[0].start);
  assert.ok(second.every((p) => p.y - p.width / 2 >= 10 - 1e-6 && p.x === 30));
});
test("rows back to back share the depth of a thin building", () => { assert.ok(plotsOf(box(30, 12), [true, false, true, false], 10).every((p) => p.depth === 6)); });
test("a plot keeps its seed wherever the list starts", () => { assert.equal(seedAt(396.2, 720.4), seedAt(396.2, 720.4)); assert.notEqual(seedAt(396, 720), seedAt(403, 720)); });
