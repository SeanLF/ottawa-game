import assert from "node:assert/strict";
import test from "node:test";
import type { Side } from "../houses/footprint-sides.ts";
import { bare, coveredBy, freeCorners, NARROW, plotsOf, seedAt, split, WIDE } from "./house-plots.ts";

const box = (w: number, d: number): Side[] =>
  (
    [
      [0, 0],
      [w, 0],
      [w, d],
      [0, d],
    ] as const
  ).map((a, k, all) => ({ a, b: all[(k + 1) % 4], foot: 0 }));

test("a front is filled exactly by plots of 5 to 9 m", () => {
  for (let long = 10; long < 90; long += 0.7)
    for (const seed of [0, 17, 133]) {
      const widths = split(long, seed);
      assert.ok(Math.abs(widths.reduce((s, w) => s + w, 0) - long) < 1e-6);
      assert.ok(
        widths.every((w) => w >= NARROW - 1e-6 && w <= WIDE + 1e-6),
        `${long}: ${widths}`,
      );
    }
});
test("a front too short for two plots stays one house, a sliver none", () => {
  assert.deepEqual(split(7.5, 3), [7.5]);
  assert.deepEqual(split(2, 3), []);
});
test("at a street corner the second row starts behind the first house", () => {
  const plots = plotsOf(box(30, 40), [true, true, false, false], 10),
    first = plots.filter((p) => p.ux === 1),
    second = plots.filter((p) => p.uy === 1);
  assert.ok(first.at(-1)?.end && first[0].start);
  assert.ok(second.every((p) => p.y - p.width / 2 >= 10 - 1e-6 && p.x === 30));
});
test("rows back to back share the depth of a thin building", () => {
  assert.ok(plotsOf(box(30, 12), [true, false, true, false], 10).every((p) => p.depth === 6));
});
test("a plot keeps its seed wherever the list starts", () => {
  assert.equal(seedAt(396.2, 720.4), seedAt(396.2, 720.4));
  assert.notEqual(seedAt(396, 720), seedAt(403, 720));
});
test("a corner house covers its side from the corner to its depth, and only the rest is bare", () => {
  const sides = box(30, 40),
    plots = plotsOf(sides, [true, false, false, false], 10),
    last = plots.at(-1)!,
    round = coveredBy(sides, 0, last).find((c) => !c.row)!;
  assert.deepEqual(round, { side: 1, from: 0, to: last.depth, row: false });
  assert.deepEqual(bare(40, [round]), [[last.depth, 40]]);
  assert.deepEqual(
    bare(
      30,
      plots.flatMap((p) => coveredBy(sides, 0, p)).filter((c) => c.side === 0),
    ),
    [],
  );
});
test("at a blunt corner the house keeps no side, so the wall there is drawn", () => {
  const sides: Side[] = (
    [
      [
        [0, 0],
        [30, 0],
      ],
      [
        [30, 0],
        [45, 20],
      ],
      [
        [45, 20],
        [0, 20],
      ],
      [
        [0, 20],
        [0, 0],
      ],
    ] as const
  ).map(([a, b]) => ({ a, b, foot: 0 }));
  assert.equal(plotsOf(sides, [true, false, false, false], 10).at(-1)!.end, false);
});
test("a building in a row whose neighbours shut both flanks has no corner", () => {
  const plots = plotsOf(box(30, 40), [true, false, false, false], 10);
  assert.ok(plots.length > 1);
  assert.ok(plots.some((p) => p.start) && plots.some((p) => p.end));
  for (const p of plots) assert.equal(p.corner, false);
});
test("the last house at a crossing of two streets has a corner and the first has none", () => {
  const plots = plotsOf(box(30, 40), [true, true, false, false], 10).filter((p) => p.ux === 1);
  assert.equal(plots.at(-1)?.end, true);
  assert.equal(plots.at(-1)?.corner, true);
  assert.equal(plots[0].start, true);
  assert.equal(plots[0].corner, false);
});
test("a free building with one street front has no corner", () => {
  const plots = plotsOf(box(7.5, 7.5), [true, false, false, false], 10);
  assert.equal(plots.length, 1);
  assert.equal(plots[0].end, true);
  assert.equal(plots[0].corner, false);
});
test("a shallow house that touches only the corner takes the corner away", () => {
  const sides = box(30, 40),
    shed = (x: number, y: number) => x > 30 && x < 36 && y > 0 && y < 4,
    corners = (solid: (x: number, y: number) => boolean) =>
      plotsOf(sides, [true, true, false, false], 10, freeCorners(sides, solid)).filter((p) => p.corner).length;
  assert.equal(
    corners(() => false),
    1,
  );
  assert.equal(corners(shed), 0);
});
