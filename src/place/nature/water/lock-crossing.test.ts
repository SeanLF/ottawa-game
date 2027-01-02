import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAt, clearOf, farFromWalls, wallsNear } from "../../../base/core/body-collision.ts";
import { heap } from "./extruded-banks.ts";
import { bars, footway, gateOf, slim, stones, WINCH, walk } from "./lock-crossing.ts";
import type { Row } from "./locks.ts";
import rules from "./shore-edges.json" with { type: "json" };

const EYES = 1.7;
const GATES: Row[] = (
  [
    [-148.55, 666.59, -142.51, 674.19, 43.88, 41.55, 46.63, 46.63],
    [-116.83, 641.41, -110.8, 649, 46.2, 43.88, 46.7, 46.63],
    [-85.11, 616.22, -79.08, 623.82, 48.73, 46.2, 51.49, 46.7],
    [-53.4, 591.04, -47.37, 598.63, 51.26, 48.73, 51.76, 51.49],
    [-21.68, 565.85, -15.65, 573.45, 54.26, 51.26, 54.76, 51.76],
    [10.03, 540.66, 16.07, 548.26, 57.33, 54.26, 57.83, 54.76],
    [41.75, 515.48, 47.78, 523.07, 60.25, 57.33, 60.75, 57.83],
    [73.47, 490.29, 79.5, 497.89, 63.75, 60.25, 64.25, 60.75],
    [105.18, 465.1, 111.21, 472.7, 63.75, 63.75, 64.25, 64.25],
  ] as const
).map(([ax, ay, bx, by, high, low, above, below]) => [ax, ay, bx, by, 0.7832, -0.6218, high, low, above, below, 1]);
type Flat = readonly [number, number];
const NARROW = 0.42,
  WIDE = 0.7,
  STEP = 0.45,
  half = 0.43;
const inside = (ring: readonly (readonly number[])[], x: number, y: number): boolean => {
  let odd = false;
  for (let k = 1; k < ring.length; k += 1) {
    const a = ring[k - 1],
      b = ring[k];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
};
const high = ({ grid: { x, y, n, z } }: ReturnType<typeof walk>, px: number, py: number): number => {
  const u = (px - x - 0.5) / 2,
    v = (py - y - 0.5) / 2,
    a = Math.floor(u),
    b = Math.floor(v),
    p = u - a,
    q = v - b,
    o = b * n + a;
  return (z[o] * (1 - p) + z[o + 1] * p) * (1 - q) + (z[o + n] * (1 - p) + z[o + n + 1] * p) * q;
};
const under = (row: Row, x: number, y: number): number | null => {
  const all = [...stones(row), walk(row)].filter((f) => inside(f.rings[0], x, y)).map((f) => high(f, x, y));
  return all.length ? Math.max(...all) : null;
};
const line = (from: Flat, to: Flat): Flat[] => {
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.05);
  return Array.from({ length: n + 1 }, (_, k) => [
    from[0] + ((to[0] - from[0]) * k) / n,
    from[1] + ((to[1] - from[1]) * k) / n,
  ]);
};
const walls = (row: Row) => [{ edges: Float32Array.from(bars(row)) }];

test("over every gate he walks from the stone on one side to the stone on the other, without a gap or a step", () => {
  for (const row of GATES) {
    const {
        leaves: [a, b],
        corner,
        stone,
      } = gateOf(row),
      way = [...line(a.leaf(a.long + 0.9, half), corner(half)), ...line(corner(half), b.leaf(b.long + 0.9, half))];
    let last = stone;
    for (const [x, y] of way) {
      const z = under(row, x, y);
      assert.ok(z !== null && Math.abs(z - last) < STEP, `${row[0]}: ${z} at ${x.toFixed(2)},${y.toFixed(2)}`);
      assert.ok(slim(row, x, y));
      const [u, v] = clearOf(walls(row), x, y, bodyAt(z, 0, EYES), NARROW);
      assert.ok(Math.hypot(u - x, v - y) < 0.02, `${row[0]}: pushed by ${Math.hypot(u - x, v - y)}`);
      last = z;
    }
  }
});
test("whoever comes from the stone at a slant is led onto the planks and over", () => {
  for (const row of GATES)
    for (const turn of [0, 1])
      for (const slant of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const { leaves, stone } = gateOf(row),
          [a, b] = turn ? [...leaves].reverse() : leaves,
          [ax, ay] = a.leaf(a.long + 0.8, 0.9),
          [bx, by] = b.leaf(b.long + 0.8, 0.9);
        let x = ax,
          y = ay;
        for (let k = 0; k < 900 && Math.hypot(x - bx, y - by) > 0.6; k += 1) {
          const look = Math.atan2(by - y, bx - x) + slant * Math.sin(k / 40),
            mx = Math.cos(look) * 0.03,
            my = Math.sin(look) * 0.03;
          if (under(row, x + mx, y) !== null) x += mx;
          if (under(row, x, y + my) !== null) y += my;
          [x, y] = clearOf(walls(row), x, y, bodyAt(stone, 0, EYES), slim(row, x, y) ? NARROW : WIDE);
        }
        assert.ok(
          Math.hypot(x - bx, y - by) <= 0.6,
          `${row[0]} way ${turn} slant ${slant}: stuck ${Math.hypot(x - bx, y - by).toFixed(1)} m short`,
        );
      }
});
test("from the lower ground steps lead up to that stone", () => {
  for (const row of GATES)
    for (const { land } of gateOf(row).leaves) {
      const { rungs, below, stone } = gateOf(row);
      if (!rungs) {
        assert.ok(stone - below < STEP);
        continue;
      }
      const { climb, ends } = rules.gate,
        foot = -climb - ends + 0.02;
      let last = below;
      for (const [x, y] of [...line(land(foot, 2.35), land(-2.2, 2.35)), ...line(land(-2.2, 2.35), land(-1.9, 0.8))]) {
        const z = under(row, x, y);
        assert.ok(z !== null && Math.abs(z - last) < STEP, `${row[0]}: ${last} to ${z}`);
        const [u, v] = clearOf(walls(row), x, y, bodyAt(z, 0, EYES), WIDE);
        assert.ok(
          Math.hypot(u - x, v - y) < 0.02,
          `${row[0]}: pushed ${Math.hypot(u - x, v - y).toFixed(2)} off the steps at ${z}`,
        );
        last = z;
      }
      assert.ok(Math.abs(last - stone) < 0.01);
    }
});
test("the balance beam and the winch stop him at their height, and he can go round the end of the beam", () => {
  const { out, beam: bar } = rules.gate;
  for (const row of GATES)
    for (const { leaf, land, long } of gateOf(row).leaves) {
      const { stone, top } = gateOf(row),
        near = (p: Flat, z: number): number => farFromWalls(wallsNear(walls(row), ...p, bodyAt(z, 0, EYES)), ...p),
        beam = leaf(long + 3, 0),
        winch = land(WINCH[0], WINCH[1] + 0.55);
      assert.ok(near(beam, stone) < 0.01 && near(beam, stone - 1) < 0.01, "at his waist and at his head");
      assert.ok(
        wallsNear([{ edges: Float32Array.from(bars(row).slice(0, 8)) }], ...beam, bodyAt(top + 0.42 + bar, 0, EYES))
          .length +
          wallsNear([{ edges: Float32Array.from(bars(row).slice(0, 8)) }], ...beam, bodyAt(top + 0.42 - 2.5, 0, EYES))
            .length ===
          0,
        "not over it and not deep under it",
      );
      assert.ok(near(winch, stone) < 0.01 && near(winch, stone + 1) > 0.3);
      assert.ok(near(leaf(long + out + WIDE + 0.05, 0), stone) > WIDE, "room at its end");
    }
});
test("whoever stands on the low side of the stone does not pop up through it", () => {
  for (const row of GATES) {
    const { leaves, stone, rungs } = gateOf(row);
    if (rungs)
      for (const { land } of leaves)
        for (const [d, o] of [
          [-3.5, 0.6],
          [-4, 3.2],
          [-1, 3.2],
        ])
          assert.ok(
            farFromWalls(wallsNear(walls(row), ...land(d, o), bodyAt(stone - 2.6, 0, EYES)), ...land(d, o)) < 0.1,
            `${row[0]} at ${d},${o}`,
          );
  }
});
test("the planks of both leaves meet in one line and lie level with the stone", () => {
  for (const row of GATES) {
    const h = heap(),
      { stone, corner } = gateOf(row);
    footway(h, row);
    const [x, y] = corner(rules.gate.walk.to),
      at = Array.from({ length: h.at.length / 3 }, (_, k) => h.at.slice(k * 3, k * 3 + 3)).filter(
        ([u, z, w]) => Math.hypot(u - x, -w - y) < 0.001 && Math.abs(z - stone) < 0.05,
      );
    assert.ok(at.length >= 2);
    assert.ok(h.index.length / 3 < 900);
  }
});
