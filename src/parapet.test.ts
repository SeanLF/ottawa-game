import assert from "node:assert/strict";
import { test } from "node:test";
import { type Edge, parapets, within } from "./parapet.ts";
import { railsOf } from "./player/rails.ts";

const ring: Edge[] = [[0, 0, 10, 2], [30, 0, 10, 2], [30, 10, 10, 8], [0, 10, 10, 2], [0, 0, 10, 2]], road = { line: [[2, 5, 10], [25, 5, 10]] as [number, number, number][], wide: 7, lanes: 2, way: "primary" };
const long = (some: [Edge, Edge][]) => some.reduce((n, [a, b]) => n + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
test("a high deck has a wall all round, and none across the end where its road goes on", () => {
  assert.equal(long(parapets(ring)), 80);
  assert.equal(long(parapets(ring, [[30, 40]])), 70);
  assert.ok(parapets(ring, [[30, 40]]).every(([a, b]) => !(a[0] === 30 && b[0] === 30)));
});
test("an opening narrower than the end leaves the wall beside it standing", () => {
  assert.deepEqual(parapets(ring, [[32, 38]]).filter(([a, b]) => a[0] === 30 && b[0] === 30).map(([a, b]) => [a[1], b[1]]), [[0, 2], [8, 10]]);
});
test("he drives through exactly the opening that is drawn", () => {
  const edges = (open?: [number, number][]) => { const e = railsOf([{ rings: [ring.map((p) => [...p] as [number, number, number, number])], truss: [], roads: [road], open }]); return Array.from({ length: e.length / 8 }, (_, k) => [e[k * 8], e[k * 8 + 2]]).filter(([a, b]) => a === 30 && b === 30).length; };
  assert.equal(edges(), 1);
  assert.equal(edges([[30, 40]]), 0);
});
test("a corner inside the opening is known, the corners of the end are not", () => {
  const more: Edge[] = [...ring.slice(0, 2), [30, 5, 10, 2], ...ring.slice(2)];
  assert.equal(within(more, [[30, 40]], more[2]), true);
  assert.equal(within(more, [[30, 40]], more[1]), false);
});
