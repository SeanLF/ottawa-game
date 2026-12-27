import assert from "node:assert/strict";
import { test } from "node:test";
import { formerlyAt } from "../road/streets.ts";
import table from "./basin.json" with { type: "json" };
import { docked, holds, LEVEL, QUAY, quayside, ring, sides, toRing, yardAt } from "./dock.ts";
import { netOf } from "./net.ts";
import { unwalled } from "./unwalled.ts";
import { edges, floors, timber, yard } from "./wharf.ts";
import { heap } from "../water/sweep.ts";

const mid = [430, 330] as const,
  dry = [600, 330] as const;
/** A wall from a to b as src/water/sweep.ts makes one face of it. */
const wall = (a: readonly number[], b: readonly number[]): Float32Array =>
    Float32Array.from(
      [
        [...b, 63],
        [...a, 63],
        [...a, 65],
        [...b, 65],
      ].flatMap(([x, y, z]) => [x, z, -y]),
    ),
  FACE = [0, 1, 2, 0, 2, 3];
test("a wall of today's canal ends at the edge of the basin, and one inside is gone", () => {
  const across = wall(mid, dry),
    inside = wall(mid, [mid[0] + 3, mid[1]]),
    outside = wall(dry, [dry[0] + 3, dry[1]]),
    was = Float32Array.from(outside);
  assert.ok(unwalled(across, FACE) && unwalled(inside, FACE) && !unwalled(outside, FACE));
  assert.deepEqual(outside, was);
  assert.ok([1, 4, 7, 10].every((k) => inside[k] < 0));
  for (const k of [0, 1, 2, 3]) assert.ok(!holds(across[k * 3], -across[k * 3 + 2]) && across[k * 3 + 1] > 60);
  assert.ok(quayside(across[3], -across[5], 1), "it reaches the edge");
});
test("no street of 1893 runs into the basin", () => {
  for (const { name, line } of netOf([]).streets)
    for (let k = 0; k < line.length; k += 2)
      assert.ok(!quayside(line[k], line[k + 1], 4), `${name} at ${line[k]},${line[k + 1]}`);
});
test("he is told the name of the water he flies over, and near it unless a street is nearer", () => {
  const pools: [string, number[]][] = [["Canal Basin", ring.flatMap(([x, y]) => [x, y])]],
    roads: [string, number[]][] = [["Maria Street", [600, 0, 600, 900]]];
  assert.equal(formerlyAt(roads, ...mid, pools), "Canal Basin");
  assert.equal(formerlyAt(roads, 408, 183, pools), "Canal Basin");
  assert.equal(formerlyAt(roads, 590, 330, pools), "Maria Street");
  assert.equal(formerlyAt(roads, 700, 700, pools), "");
});
const on = ([ring]: readonly (readonly (readonly number[])[])[], x: number, y: number): boolean =>
  ring.reduce((odd, b, k) => {
    const a = ring[(k + ring.length - 1) % ring.length];
    return a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !odd : odd;
  }, false);
const dryland = (): boolean => false,
  runs = edges(dryland),
  walks = floors(runs);
test("the edge of the basin is one line with no corner sharper than forty degrees", () => {
  ring.forEach(([x, y], k) => {
    const [a, b] = [ring[(k + ring.length - 1) % ring.length], ring[(k + 1) % ring.length]],
      turn = Math.abs(
        ((Math.atan2(b[1] - y, b[0] - x) - Math.atan2(y - a[1], x - a[0]) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI,
      );
    assert.ok(turn < 0.7, `${turn} at ${x},${y}`);
  });
  runs.slice(1).forEach(({ nodes: [a] }, k) => {
    const b = runs[k].nodes.at(-1)!;
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.01);
  });
});
test("from the yard over the planks to the end of a pier he walks without a step or a gap", () => {
  const ground = docked(() => 66),
    under = (x: number, y: number): number =>
      Math.max(ground(x, y)!, ...walks.filter(({ rings }) => on(rings, x, y)).map(({ grid }) => grid.z[0]));
  for (const { side, at: mid, long } of table.piers) {
    const { at } = sides[side];
    let last = under(...at(mid, -12));
    for (let left = -12; left < long - 0.1; left += 0.1) {
      const z = under(...at(mid, left));
      assert.ok(Math.abs(z - last) < 0.2 && z > LEVEL + 0.5, `${last} to ${z} at pier ${mid}, ${left}`);
      last = z;
    }
  }
});
test("behind every wharf lies level trodden ground, and none lies on the water", () => {
  const ground = docked(() => 70);
  for (const { side, from, to, wide, yard: deep } of table.wharves)
    for (let s = from + 2; s < to - 2; s += 4)
      for (let out = wide; out < deep - 1; out += 2) {
        const [x, y] = sides[side].at(s, -out);
        assert.ok(yardAt(x, y) > 0 && Math.abs(ground(x, y)! - QUAY) < 0.2, `${side} ${s} ${out}`);
      }
  const { at, index } = yard(dryland);
  assert.ok(index.length / 3 < 12000);
  assert.ok(index.some((k) => toRing(at[k * 3], -at[k * 3 + 2]) > 15));
});
test("the timber is no more than a street of houses to draw", () => {
  const h = heap();
  timber(h, runs);
  assert.ok(h.index.length / 3 < 40000, String(h.index.length / 3));
});
