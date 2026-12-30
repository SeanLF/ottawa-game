import assert from "node:assert/strict";
import { test } from "node:test";
import { apart } from "./blueprint.ts";
import type { Point } from "./plan.ts";

test("apart gives the same distance without unpacking every side of every ring", () => {
  const plain = (outline: readonly Point[][], x: number, y: number): number => {
    let least = Infinity;
    for (const ring of outline) {
      let odd = false;
      for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
        const [ax, ay] = ring[j],
          [bx, by] = ring[k],
          dx = bx - ax,
          dy = by - ay,
          u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        if (ay > y !== by > y && x < (dx * (y - ay)) / dy + ax) odd = !odd;
        least = Math.min(least, Math.hypot(ax + dx * u - x, ay + dy * u - y));
      }
      if (odd) return 0;
    }
    return least;
  };
  const rings: Point[][] = [
      [
        [0, 0],
        [6, 0],
        [6, 2],
        [2, 2],
        [2, 6],
        [0, 6],
      ],
      [
        [10, 0],
        [14, 0],
        [14, 4],
        [10, 4],
      ],
    ],
    inside: number[] = [];
  let seed = 20261224;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let n = 0; n < 2000; n += 1) {
    const x = rnd() * 18 - 2,
      y = rnd() * 12 - 3,
      got = apart(rings, x, y);
    assert.equal(got, plain(rings, x, y));
    inside.push(got);
  }
  assert.ok(inside.some((d) => d === 0));
  assert.ok(inside.some((d) => d > 0));
});
