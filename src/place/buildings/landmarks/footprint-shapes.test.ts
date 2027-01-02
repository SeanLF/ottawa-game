import assert from "node:assert/strict";
import test from "node:test";
import { edges, topAt, wallsOf } from "./footprint-shapes.ts";

type Point = [number, number, number];
const box = (x0: number, y0: number, x1: number, y1: number, high: number, more = {}) => {
  const c = (
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ] as const
  ).map(([x, y]): Point => [x, y, high]);
  return {
    ring: c.map(([x, y]) => [x, y]),
    holes: [],
    roof: [
      [c[0], c[1], c[2]],
      [c[0], c[2], c[3]],
    ],
    box: [x0, y0, x1, y1],
    glass: false,
    ...more,
  };
};
interface Wall {
  a: number[];
  b: number[];
  down: number[];
  n: number[];
}
const area = (list: Wall[]) =>
  list.reduce(
    (s, { a, b, down }) => s + (Math.hypot(b[0] - a[0], b[1] - a[1]) * (a[2] - down[0] + b[2] - down[1])) / 2,
    0,
  );

test("a box alone has its four walls, and they look outward", () => {
  const w: Wall[] = wallsOf([box(0, 0, 10, 6, 8)], 0, 0);
  assert.equal(w.length, 4);
  assert.equal(area(w), 32 * 8);
  for (const { a, b, n } of w) assert.ok(((a[0] + b[0]) / 2 - 5) * n[0] + ((a[1] + b[1]) / 2 - 3) * n[1] > 0);
});

test("a tower on a lower house shows only what stands above that house", () => {
  const parts = [box(0, 0, 10, 10, 20), box(10, 0, 20, 10, 6)],
    tower: Wall[] = wallsOf(parts, 0, 0),
    low: Wall[] = wallsOf(parts, 1, 0);
  assert.equal(area(tower), 3 * 10 * 20 + 10 * 14);
  assert.equal(area(low), 3 * 10 * 6);
});

test("a stone wall stays behind glass, glass between two glass rooms goes", () => {
  const glass = { glass: true },
    parts = [box(0, 0, 10, 10, 12), box(10, 0, 20, 10, 12, glass), box(20, 0, 30, 10, 12, glass)];
  assert.equal(area(wallsOf(parts, 0, 0)), 4 * 10 * 12);
  assert.equal(area(wallsOf(parts, 1, 0)), 2 * 10 * 12);
});

test("a wall next to two neighbours is cut where they meet", () => {
  const w: Wall[] = wallsOf([box(0, 0, 10, 10, 20), box(10, 0, 20, 4, 5), box(10, 4, 20, 10, 9)], 0, 0);
  assert.equal(area(w), 3 * 200 + 4 * 15 + 6 * 11);
});

test("a gable knows its ridge and its highest point", () => {
  const roof: Point[][] = [
    [
      [0, 0, 4],
      [10, 0, 4],
      [10, 3, 7],
    ],
    [
      [0, 0, 4],
      [10, 3, 7],
      [0, 3, 7],
    ],
    [
      [0, 3, 7],
      [10, 3, 7],
      [10, 6, 4],
    ],
    [
      [0, 3, 7],
      [10, 6, 4],
      [0, 6, 4],
    ],
  ];
  assert.equal(edges(roof).creases.length, 1);
  assert.equal(edges(roof).rim.length, 6);
  assert.ok(
    Math.abs((topAt(roof, 5, 3) ?? 0) - 7) < 1e-9 &&
      Math.abs((topAt(roof, 5, 1.5) ?? 0) - 5.5) < 1e-9 &&
      topAt(roof, 11, 3) === null,
  );
});
