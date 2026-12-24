import assert from "node:assert/strict";
import test from "node:test";
import { dormers, eaves, traced } from "./extras.mjs";

const slope = (high: number) => ({ ring: [[0, 0], [12, 0], [12, 4], [0, 4]], holes: [], box: [0, 0, 12, 4], roof: [[[0, 0, high], [12, 0, high], [12, 4, high + 6]], [[0, 0, high], [12, 4, high + 6], [0, 4, high + 6]]] });

test("a box is traced by its middle, its sides and its turn", () => {
  const { ring } = traced({ at: [10, 20], long: 8, wide: 2, turn: 90, height: 5 });
  assert.deepEqual(ring.map((p: number[]) => p.map(Math.round)), [[11, 16], [11, 24], [9, 24], [9, 16]]);
});

test("dormers stand on the lower edge of a steep roof only", () => {
  const roof = slope(10), found = eaves([roof], roof, 3);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].out, [0, -1]);
  assert.equal(found[0].long, 12);
});

test("no dormer looks into the wall of a higher neighbour", () => {
  const roof = slope(10), wall = { ring: [[0, -5], [12, -5], [12, 0], [0, 0]], holes: [], roof: [[[0, -5, 30], [12, -5, 30], [12, 0, 30]], [[0, -5, 30], [12, 0, 30], [0, 0, 30]]] };
  assert.equal(eaves([roof, wall], roof, 3).length, 0);
});

test("a dormer ends where its ridge meets the slope", () => {
  const all: number[][] = [], s = { put: (_: string, points: number[][]) => { all.push(...points); } }, roof = slope(10), [eave] = eaves([roof], roof, 3);
  dormers(s, eave, { every: 4, wide: 1.5, high: 1.8 }, { wall: "granite", roof: "copper" }, {});
  for (const [x, y, z] of all) assert.ok(x > 0 && x < 12 && y >= 0 && y <= 4.01 && z <= 10 + y * 1.5 + 3.4);
  assert.ok(Math.abs(Math.max(...all.map((p) => p[1])) - Math.max(...all.map((p) => (p[2] - 10) / 1.5))) < 0.1);
});
