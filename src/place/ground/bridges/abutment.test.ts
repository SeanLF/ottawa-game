import assert from "node:assert/strict";
import { test } from "node:test";
import { abutments, type Edge, hidden } from "./abutment.ts";

const bridge = (ground: (x: number) => number): Edge[] => {
    const out: Edge[] = [];
    for (let x = 0; x <= 60; x += 2.5) out.push([x, 0, 10, ground(x)]);
    for (let x = 60; x >= 0; x -= 2.5) out.push([x, 12, 10, ground(x)]);
    return [...out, out[0]];
  },
  valley = (x: number) => (x < 20 || x > 40 ? 10 : 2);

test("a bridge over a valley gets one wall across under each end, from edge to edge", () => {
  const made = abutments(bridge(valley)),
    fronts = made.flatMap((m) => (m.front ? [m.front] : []));
  assert.equal(fronts.length, 2);
  for (const [a, b] of fronts) {
    assert.equal(Math.abs(a[1] - b[1]), 12);
    assert.equal(a[0], b[0]);
    assert.equal(a[3], 2);
  }
});
test("where the ground breaks off beside an edge, a pier covers the break: from the last high place to the first low one", () => {
  const piers = abutments(bridge(valley)).flatMap((m) => m.piers);
  assert.equal(piers.length, 4);
  for (const pair of piers)
    assert.deepEqual(
      pair.map((p) => p[3]).sort((a, b) => a - b),
      [2, 10],
    );
});
test("a gentle bank needs no pier", () => {
  assert.equal(abutments(bridge((x) => 10 - Math.min(8, Math.min(x, 60 - x) * 0.3))).flatMap((m) => m.piers).length, 0);
});
test("a deck that lies on the ground all along, or nowhere, has no abutment", () => {
  assert.deepEqual(abutments(bridge(() => 10)), []);
  assert.deepEqual(abutments(bridge(() => 0)), []);
});
test("a high bank halfway along one edge is no bridge end, so nothing is walled off across the deck", () => {
  const ring = bridge(valley).map((p): Edge => (p[1] === 0 && p[0] >= 28 && p[0] <= 32 ? [p[0], p[1], p[2], 9] : p));
  assert.equal(abutments(ring).filter((m) => m.front).length, 2);
});
test("the wall under a bridge end never stands out of the road, also where the road dips between its edges", () => {
  const dip = (_x: number, y: number) => 10 - 0.6 * Math.sin((Math.PI * y) / 12),
    wall = hidden(
      [
        [20, 0, 10, 2],
        [20, 12, 10, 2],
      ],
      dip,
    );
  for (const [x, y, top] of wall) assert.ok(top <= dip(x, y) - 0.1);
  assert.deepEqual(
    [wall[0].slice(0, 2), wall.at(-1)!.slice(0, 2)],
    [
      [20, 0],
      [20, 12],
    ],
  );
});
