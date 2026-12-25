import assert from "node:assert/strict";
import { test } from "node:test";
import { formerlyAt } from "../streets.ts";
import { holds, quayside, ring } from "./dock.ts";
import { netOf } from "./net.ts";
import { unwalled } from "./unwalled.ts";

const mid = [430, 330] as const, dry = [600, 330] as const;
/** A wall from a to b as src/water/sweep.ts makes one face of it. */
const wall = (a: readonly number[], b: readonly number[]): Float32Array => Float32Array.from([[...b, 63], [...a, 63], [...a, 65], [...b, 65]].flatMap(([x, y, z]) => [x, z, -y])), FACE = [0, 1, 2, 0, 2, 3];
test("a wall of today's canal ends at the edge of the basin, and one inside is gone", () => {
  const across = wall(mid, dry), inside = wall(mid, [mid[0] + 3, mid[1]]), outside = wall(dry, [dry[0] + 3, dry[1]]), was = Float32Array.from(outside);
  assert.ok(unwalled(across, FACE) && unwalled(inside, FACE) && !unwalled(outside, FACE));
  assert.deepEqual(outside, was);
  assert.ok([1, 4, 7, 10].every((k) => inside[k] < 0));
  for (const k of [0, 1, 2, 3]) assert.ok(!holds(across[k * 3], -across[k * 3 + 2]) && across[k * 3 + 1] > 60);
  assert.ok(quayside(across[3], -across[5], 1), "it reaches the edge");
});
test("no street of 1893 runs into the basin", () => {
  for (const { name, line } of netOf([]).streets) for (let k = 0; k < line.length; k += 2) assert.ok(!quayside(line[k], line[k + 1], 4), `${name} at ${line[k]},${line[k + 1]}`);
});
test("he is told the name of the water he flies over, and near it unless a street is nearer", () => {
  const pools: [string, number[]][] = [["Canal Basin", ring.flatMap(([x, y]) => [x, y])]], roads: [string, number[]][] = [["Maria Street", [600, 0, 600, 900]]];
  assert.equal(formerlyAt(roads, ...mid, pools), "Canal Basin");
  assert.equal(formerlyAt(roads, 408, 183, pools), "Canal Basin");
  assert.equal(formerlyAt(roads, 590, 330, pools), "Maria Street");
  assert.equal(formerlyAt(roads, 700, 700, pools), "");
});
