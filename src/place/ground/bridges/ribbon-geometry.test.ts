import assert from "node:assert/strict";
import { test } from "node:test";
import { along, facet, ribbons, type Spot } from "./ribbon-geometry.ts";

const n = 65,
  bumps = Float32Array.from({ length: n * n }, (_, k) => 60 + 1.4 * Math.sin(k * 12.9898) * Math.cos((k % n) * 0.7)),
  ground = (p: Spot) => facet(bumps, n, p[0], p[1]);
const bent: Spot[] = [
    [10, 10],
    [12.5, 10.3],
    [14.6, 11.6],
    [16.1, 13.6],
    [18.2, 15],
    [20.7, 15.2],
  ],
  path = bent.slice(1).map((b, k) => ({ a: bent[k], b, wide: 2.6 })),
  quads = ribbons(path).map(({ left, right }): Spot[] => [right[0], right[1], left[1], left[0]]);
const size = (s: Spot[]) =>
  Math.abs(
    s.reduce((sum, p, k) => {
      const q = s[(k + 1) % s.length];
      return sum + p[0] * q[1] - q[0] * p[1];
    }, 0),
  ) / 2;
const inner = (s: Spot[]) =>
  Array.from({ length: 40 }, (_, k) => {
    const w = s.map((_, j) => Math.abs(Math.sin(k * 7.3 + j * 3.1)) + 0.01),
      all = w.reduce((a, b) => a + b);
    return {
      w: w.map((v) => v / all),
      at: s.reduce<Spot>((c, p, j) => [c[0] + (p[0] * w[j]) / all, c[1] + (p[1] * w[j]) / all], [0, 0]),
    };
  });

test("a path lies on the ground everywhere, however rough the ground is", () => {
  for (const part of quads.flatMap(along))
    for (const { w, at } of inner(part))
      assert.ok(Math.abs(part.reduce((z, p, j) => z + ground(p) * w[j], 0) - ground(at)) < 1e-3);
});
test("one flat plate for each piece sinks into the same ground", () => {
  const worst = Math.max(
    ...quads.flatMap((q) => inner(q).map(({ w, at }) => ground(at) - q.reduce((z, p, j) => z + ground(p) * w[j], 0))),
  );
  assert.ok(worst > 0.3);
});
test("cutting loses nothing and adds nothing", () => {
  for (const q of quads) assert.ok(Math.abs(along(q).reduce((sum, s) => sum + size(s), 0) - size(q)) < 1e-4);
});
test("two pieces of a bent path share their corners, so no wedge of grass opens between them", () => {
  const made = ribbons(path);
  made.slice(1).forEach((r, k) => {
    assert.deepEqual(r.left[0], made[k].left[1]);
    assert.deepEqual(r.right[0], made[k].right[1]);
  });
});
test("a path that ends and one that starts elsewhere stay apart", () => {
  const [first, second] = ribbons([
    { a: [0, 0], b: [2, 0], wide: 2 },
    { a: [8, 8], b: [8, 10], wide: 2 },
  ]);
  assert.deepEqual(
    [first.left[1], second.left[0]],
    [
      [2, 1],
      [7, 8],
    ],
  );
});
