import assert from "node:assert/strict";
import { test } from "node:test";
import { clear, squeezes } from "./squeeze.ts";

const row = (...line: [number, number, number, number]): number[] => line;
const angle = (27 * Math.PI) / 180,
  ux = Math.cos(angle),
  uy = Math.sin(angle),
  nx = -uy,
  ny = ux;
const gap = (wide: number): number[] => {
  const half = wide / 2,
    ax = -ux * 6 + nx * -half,
    ay = -uy * 6 + ny * -half,
    bx = ux * 6 + nx * -half,
    by = uy * 6 + ny * -half;
  return [...row(ax, ay, bx, by), ...row(ax + nx * wide, ay + ny * wide, bx + nx * wide, by + ny * wide)];
};
const walk = (edges: number[], from: [number, number], to: [number, number], body = 0.3): boolean =>
  clear(edges, from, to, body);

test("a 1.0 m gap between walls at 27 degrees is passable", () => {
  assert.equal(walk(gap(1), [-ux * 3, -uy * 3], [ux * 3, uy * 3]), true);
});
test("a 0.5 m gap between walls at 27 degrees is too narrow", () => {
  assert.equal(walk(gap(0.5), [-ux * 8, -uy * 8], [ux * 3, uy * 3]), false);
});
test("a long fast step cannot cross a wall", () => {
  const wall = row(0, -5, 0, 5);
  assert.equal(walk(wall, [-1.5, 0], [1.5, 0]), false);
  assert.equal(walk(wall, [-1.5, 0], [-1.5, 3]), true);
});
test("somebody already nearer than his body gets out", () => {
  const wall = row(0, -5, 0, 5);
  assert.equal(walk(wall, [-0.1, 0], [-1.5, 0]), true);
  assert.equal(walk(wall, [0.1, 0], [1.5, 0]), true);
});
test("moving along a wall slides without being blocked", () => {
  const wall = row(0, -5, 0, 5);
  let x = 0.3,
    y = -4;
  for (let k = 0; k < 80; k += 1) {
    const nextY = y + 0.1;
    assert.equal(walk(wall, [x, y], [x, nextY]), true);
    y = nextY;
  }
  assert.ok(y > 3.9);
});
test("only walls close by speak for a spot that the coarse map calls solid", () => {
  assert.equal(squeezes(row(0, -5, 0, 5), [1.2, 0], [1.1, 0]), true);
  assert.equal(squeezes(row(0, -5, 0, 5), [4.2, 0], [4.1, 0]), false);
  assert.equal(squeezes([], [0, 0], [0.1, 0]), false);
});
