import assert from "node:assert/strict";
import test from "node:test";
import type { Side } from "../houses/footprint-sides.ts";
import { gridOf, heightAt } from "./height-grid.ts";
import { generate } from "./nordic.worker.ts";

const roof = () => {
  const a = [0, 0, 3],
    b = [0, 4, 3],
    c = [3, 4, 5],
    d = [3, 0, 5],
    e = [6, 4, 3],
    f = [6, 0, 3];
  return [...a, ...b, ...c, ...a, ...c, ...d, ...d, ...c, ...e, ...d, ...e, ...f];
};

test("a pitched roof gives the ridge height in the middle, the eaves height at the edge, and nothing outside", () => {
  const grid = gridOf({ x0: -0.75, y0: -0.75, x1: 6.75, y1: 4.75 }, roof());
  assert.equal(heightAt(grid, 3, 2), 5);
  assert.equal(heightAt(grid, 0, 2), 3);
  assert.equal(heightAt(grid, 6, 2), 3);
  assert.equal(heightAt(grid, -0.5, 2), null);
  assert.equal(heightAt(grid, -2, 2), null);
  assert.equal(heightAt(grid, 3, 8), null);
});

const box = (w: number, d: number): Side[] =>
  (
    [
      [0, 0],
      [w, 0],
      [w, d],
      [0, d],
    ] as const
  ).map((a, k, all) => ({ a, b: all[(k + 1) % 4], foot: 0 }));

test("the generated houses for a simple rectangular site reach the height of the highest drawn vertex", () => {
  const made = generate({
    key: "0,0",
    turn: 1,
    sites: [
      {
        sides: box(20, 20),
        front: [true, false, false, false],
        shut: [false, false, false, false],
        free: [true, true, true, true],
        feet: [0, 0, 0, 0],
        base: 0,
        top: 10,
        seed: 7,
      },
    ],
  });
  assert.ok(made.houses > 0);
  assert.ok(made.grids.length > 0);
  let highest = -Infinity;
  for (const g of made.grids) for (const h of g.heights) if (!Number.isNaN(h)) highest = Math.max(highest, h);
  let drawn = -Infinity;
  for (const p of made.parts) if (!p.near) for (let k = 1; k < p.at.length; k += 3) drawn = Math.max(drawn, p.at[k]);
  assert.ok(Math.abs(highest - drawn) <= 0.3, `${highest} vs ${drawn}`);
});
