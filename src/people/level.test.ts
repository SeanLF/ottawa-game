import assert from "node:assert/strict";
import { test } from "node:test";
import { shutBy } from "../road/shut.ts";
import { grades, may, stands } from "./level.ts";

/** A highway along x on a bridge of 5.5 m over a street along y, and on the ground, seven metres up on its bank, on both sides. */
const bank = (x: number): number => (Math.abs(x) < 12 ? 66 : 71.5),
  land = {
    height: (x: number, _y: number) => bank(x),
    deck: (x: number, y: number) => (Math.abs(x) < 14 && Math.abs(y) < 10 ? 71.6 : null),
    shut: shutBy([[9, -200, 0, 71.5, 200, 0, 71.5]]),
  };
const lines = [
    [
      [0, -40],
      [0, -9],
    ],
    [
      [0, -9],
      [0, 9],
    ],
    [
      [0, 9],
      [0, 40],
    ],
    [
      [-13, -9.5],
      [13, -9.5],
    ],
  ],
  ways = lines.map(([a, b], k) => ({
    ends: [
      [0, 1],
      [1, 2],
      [2, 3],
      [8, 9],
    ][k] as [number, number],
    long: Math.hypot(b[0] - a[0], b[1] - a[1]),
  }));
const meets = new Map([
    [0, [0]],
    [1, [0, 1]],
    [2, [1, 2]],
    [3, [2]],
    [8, [3]],
    [9, [3]],
  ]),
  spot = (k: number, s: number): [number, number] => {
    const [a, b] = lines[k],
      t = s / ways[k].long;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
test("whoever appears on a pavement under the highway stands under it, although that piece of pavement lies wholly under the bridge", () => {
  const { at } = grades(land, ways, meets, spot);
  for (const [k, s] of [
    [0, 30],
    [1, 0],
    [1, 9],
    [1, 18],
    [2, 1],
  ])
    assert.equal(at(k, s), 66, `${k} at ${s}`);
});
test("nobody steps onto the highway, its shoulder or its bridge; under it everybody passes", () => {
  assert.equal(may(land, 50, 5, 71.5, { x: 50, y: 9.5, z: 71.5 }), false);
  assert.equal(may(land, 50, 9.5, 71.5), true);
  assert.equal(may(land, 0, 0, 71.6), false);
  assert.equal(may(land, 0, 0, 66), true);
});
test("nobody drops onto it from a bridge above", () => {
  const over = { ...land, deck: (x: number, _y: number) => (x > 40 && x < 50 ? 78 : null) };
  assert.equal(may(over, 45, 0, 78), true);
  assert.equal(may(over, 51, 0, 78, { x: 49, y: 0, z: 78 }), false);
});
test("whoever got out of a car on the highway may leave it", () => {
  assert.equal(may(land, 50, 5, 71.5, { x: 50, y: 4, z: 71.5 }), true);
});
test("a shelter and those who wait at a stop under the highway stand on the street, on another bridge they stand on it", () => {
  assert.equal(stands(land, 0, 0), 66);
  assert.equal(stands({ ...land, shut: undefined }, 0, 0), 71.6);
});
