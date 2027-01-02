import assert from "node:assert/strict";
import { test } from "node:test";
import { railsOf } from "../../../play/player/rails.ts";
import { holds, plates } from "./deck-floor.ts";
import { across, type Edge, parapets, within } from "./parapet.ts";
import { railsAmong } from "./rails.ts";

const ring: Edge[] = [
    [0, 0, 10, 2],
    [30, 0, 10, 2],
    [30, 10, 10, 8],
    [0, 10, 10, 2],
    [0, 0, 10, 2],
  ],
  road = {
    line: [
      [2, 5, 10],
      [25, 5, 10],
    ] as [number, number, number][],
    wide: 7,
    lanes: 2,
    way: "primary",
  };
const long = (some: [Edge, Edge][]) => some.reduce((n, [a, b]) => n + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
test("a high deck has a wall all round, and none across the end where its road goes on", () => {
  assert.equal(long(parapets(ring)), 80);
  assert.equal(long(parapets(ring, [[30, 40]])), 70);
  assert.ok(parapets(ring, [[30, 40]]).every(([a, b]) => !(a[0] === 30 && b[0] === 30)));
});
test("an opening narrower than the end leaves the wall beside it standing", () => {
  assert.deepEqual(
    parapets(ring, [[32, 38]])
      .filter(([a, b]) => a[0] === 30 && b[0] === 30)
      .map(([a, b]) => [a[1], b[1]]),
    [
      [0, 2],
      [8, 10],
    ],
  );
});
test("he drives through exactly the opening that is drawn", () => {
  const edges = (open?: [number, number][]) => {
    const e = railsOf([
      { rings: [ring.map((p) => [...p] as [number, number, number, number])], truss: [], roads: [road], open },
    ]);
    return Array.from({ length: e.length / 8 }, (_, k) => [e[k * 8], e[k * 8 + 2]]).filter(
      ([a, b]) => a === 30 && b === 30,
    ).length;
  };
  assert.equal(edges(), 1);
  assert.equal(edges([[30, 40]]), 0);
});
test("a rail that the road of another deck crosses is neither drawn nor solid, and one it passes under is both", () => {
  const crossing = (z: number) => ({
      ...{ rings: [], truss: [] },
      roads: [
        {
          ...road,
          line: [
            [15, -5, z],
            [15, 5, z],
          ] as [number, number, number][],
        },
      ],
    }),
    deck = { ...crossing(0), rings: [ring.map((p) => [...p] as [number, number, number, number])], roads: [] },
    solid = (z: number) => railsOf([deck, crossing(z)]).length / 8,
    drawn = (z: number) => railsAmong(deck, [deck, crossing(z)]).length;
  assert.deepEqual([drawn(10), solid(10)], [3, 3]);
  assert.deepEqual([drawn(4), solid(4)], [4, 4]);
});
test("a corner inside the opening is known, the corners of the end are not", () => {
  const more: Edge[] = [...ring.slice(0, 2), [30, 5, 10, 2], ...ring.slice(2)];
  assert.equal(within(more, [[30, 40]], more[2]), true);
  assert.equal(within(more, [[30, 40]], more[1]), false);
});
test("a deck that ends in the middle of its lanes has no wall there, and a plate carries the road on", () => {
  const short: Edge[] = [
      [0, 0, 10, 2],
      [30, 0, 10, 2],
      [30, 10, 10, 2],
      [0, 10, 10, 2],
      [0, 0, 10, 2],
    ],
    [end, side] = [
      [short[1], short[2]],
      [short[0], short[1]],
    ],
    reaching = {
      ...road,
      line: [
        [2, 5, 10],
        [29, 5, 10],
      ] as [number, number, number][],
    };
  assert.deepEqual(across([reaching], end[0], end[1]), [1, 0]);
  assert.equal(across([reaching], side[0], side[1]), null);
  assert.equal(across([road], end[0], end[1]), null, "a road that ends before the edge is not cut off by it");
  assert.equal(across([{ ...reaching, lanes: 0 }], end[0], end[1]), null, "a footbridge keeps its rails");
  const laid = plates({ rings: [short], roads: [reaching] }).filter(({ rings }) => holds(rings, 31, 5));
  assert.equal(laid.length, 1);
  assert.ok(Math.abs(laid[0].grid.z[0] - 10) < 0.05);
});
