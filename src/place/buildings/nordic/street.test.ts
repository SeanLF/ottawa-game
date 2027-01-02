import assert from "node:assert/strict";
import test from "node:test";
import type { Side } from "../houses/footprint-sides.ts";
import { plotsOf } from "./house-plots.ts";
import { dress } from "./street.ts";

const box = (w: number, d: number): Side[] =>
  (
    [
      [0, 0],
      [w, 0],
      [w, d],
      [0, d],
    ] as const
  ).map((a, k, all) => ({ a, b: all[(k + 1) % 4], foot: 0 }));

test("a generated row of five houses never puts two pipes closer than 1.5 m", () => {
  let pipes = 0;
  let rows = 0;
  for (let long = 30; long < 46; long += 1) {
    const plots = plotsOf(box(long, 40), [true, false, false, false], 10);
    if (plots.length !== 5) continue;
    rows += 1;
    const made = dress(plots.map((plot) => ({ ...plot, floors: 3, base: 0 })));
    const spots = made.flatMap((house) =>
      house.copies
        .filter((copy) => copy.mesh.startsWith("downpipe"))
        .map((copy) => house.lot.x + house.lot.width / 2 - copy.at[0]),
    );
    pipes += spots.length;
    for (let a = 0; a < spots.length; a++)
      for (let b = a + 1; b < spots.length; b++)
        assert.ok(Math.abs(spots[a] - spots[b]) >= 1.5, `${long}: ${spots[a]} vs ${spots[b]}`);
  }
  assert.ok(rows > 1);
  assert.ok(pipes > 1);
});
