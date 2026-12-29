import assert from "node:assert/strict";
import { test } from "node:test";
import { clear } from "./squeeze.ts";

const row = (ax: number, ay: number, bx: number, by: number, from = 0, top = 12, base = 0): number[] => [
  ax,
  ay,
  bx,
  by,
  from,
  top,
  base,
  0,
];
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
  clear(edges, { x: from[0], y: from[1] }, { x: to[0], y: to[1] }, body);

test("a 1.0 m gap between walls at 27 degrees is passable", () => {
  assert.equal(walk(gap(1), [-ux * 3, -uy * 3], [ux * 3, uy * 3]), true);
});
test("a 0.5 m gap between walls at 27 degrees is too narrow", () => {
  assert.equal(walk(gap(0.5), [-ux * 3, -uy * 3], [ux * 3, uy * 3]), false);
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
test("a wall only reaches the height it stands at", () => {
  const high = row(0, -5, 0, 5, 5, 12, 0);
  assert.equal(clear(high, { x: -1, y: 0, z: 1 }, { x: 1, y: 0, z: 1 }), true);
  assert.equal(clear(high, { x: -1, y: 0, z: 8 }, { x: 1, y: 0, z: 8 }), false);
});
