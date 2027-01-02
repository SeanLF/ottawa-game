import assert from "node:assert/strict";
import { test } from "node:test";
import { SphereGeometry, Vector2, Vector3 } from "three";
import {
  band,
  caster,
  closest,
  cloth,
  evened,
  hull,
  mixed,
  outline,
  patches,
  PIECE,
  skirt,
  slimmed,
} from "./tailor.ts";

test("a ray from inside finds the skin, and nothing beyond its reach", () => {
  const ball = new SphereGeometry(0.2, 24, 16),
    cast = caster(new Float32Array(ball.attributes.position.array), Array.from(ball.index?.array ?? []));
  assert.ok(Math.abs((cast(new Vector3(), new Vector3(1, 0, 0), 1) ?? 0) - 0.2) < 0.01);
  assert.equal(cast(new Vector3(), new Vector3(1, 0, 0), 0.1), null);
});
test("cloth spans the gap between two legs and never cuts into them", () => {
  const legs = Array.from({ length: 36 }, (_, k) => {
      const a = (k / 36) * Math.PI * 2;
      return 0.1 + 0.08 * Math.abs(Math.cos(a));
    }),
    line = outline(legs) ?? [];
  line.forEach((r, k) => {
    assert.ok(r >= legs[k] - 1e-6, `${k}: ${r} under ${legs[k]}`);
  });
  assert.equal(outline(Array(36).fill(null)), null);
});
test("a hull keeps the corners and drops what lies inside", () => {
  assert.equal(
    hull(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0.5, 0.5],
      ].map(([x, y]) => new Vector2(x, y)),
    ).length,
    4,
  );
});
test("smoothing keeps cloth outside the body", () => {
  const rows = [
    [0.1, 0.1, 0.1],
    [0.2, 0.2, 0.2],
    [0.1, 0.1, 0.1],
  ];
  evened(rows).forEach((row, y) => {
    row.forEach((r, x) => {
      assert.ok(r >= rows[y][x] - 0.004 - 1e-9);
    });
  });
});
test("a hem follows the leg on its own side, the waist stays with the hips", () => {
  const of = (x: number, y: number) => new Map(skirt(new Vector3(x, y, 0.1), 0.9, 0.55, [[0, 1]], [0, 1, 2]));
  assert.ok((of(0.12, 0.55).get(1) ?? 0) > 0.7);
  assert.ok((of(-0.12, 0.55).get(2) ?? 0) > 0.7);
  assert.equal(of(0.12, 0.95).get(0), 1);
});
test("a leg gets thinner only where the coat hides it", () => {
  const bone: [Vector3, Vector3] = [new Vector3(0.09, 0.9, 0), new Vector3(0.09, 0.5, 0)],
    wide = (y: number) => slimmed(new Vector3(0.17, y, 0), 0.6, bone).x - 0.09;
  assert.equal(wide(0.55), 0.17 - 0.09);
  assert.ok(wide(0.7) < 0.02);
  assert.equal(slimmed(new Vector3(0.17, 0.7, 0), 0.6, bone).y, 0.7);
});
test("shares of a new point add up to one, from three bones at most", () => {
  const near = closest(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]), [0, 1, 2, 3], (k) => [[k, 1]])(
    new Vector3(0.1, 0.1, 0.1),
    4,
  );
  assert.ok(near.length <= 3);
  assert.ok(Math.abs(near.reduce((a, [, s]) => a + s, 0) - 1) < 1e-9);
  assert.equal(near[0][0], 0);
});
test("a sheet of cloth is made of whole triangles of one piece", () => {
  const c = cloth(),
    ring = (y: number) => [0, 1, 2].map((x) => ({ p: new Vector3(x, y, 0), u: x / 2, v: y }));
  c.sheet([ring(0), ring(1), ring(2)], PIECE.scarf, () => [[0, 1]]);
  assert.equal(c.index.length / 3, 8);
  assert.ok(c.piece.every((p) => p === PIECE.scarf));
});
test("patches that share no corner are told apart", () => {
  assert.deepEqual(
    patches([0, 1, 2, 2, 1, 3, 4, 5, 6], 7)
      .map((p) => p.length)
      .sort(),
    [3, 4],
  );
});
test("under a long coat the legs are thin above its hem and full again where they meet", () => {
  const top = new Vector3(0.09, 0.9, 0),
    knee = new Vector3(0.09, 0.5, 0),
    wide = (y: number, fork?: number): number => slimmed(new Vector3(0.17, y, 0), 0.46, [top, knee], fork).x - 0.09;
  assert.ok(wide(0.54, 0.78) < 0.03 && wide(0.78, 0.78) > 0.06);
  assert.ok(Math.abs(wide(0.4, 0.78) - 0.08) < 1e-9);
});
test("cloth between two pieces moves with both, and a band holds all points that it goes round", () => {
  assert.deepEqual(mixed([[0, 1]], [[1, 1]], 0.25), [
    [0, 0.75],
    [1, 0.25],
  ]);
  assert.ok(
    mixed(
      [
        [0, 0.5],
        [1, 0.5],
      ],
      [
        [2, 0.6],
        [3, 0.4],
      ],
      0.5,
    ).length === 3,
  );
  const round = band([new Vector2(1, 0), new Vector2(0, 2), new Vector2(-1, 0), new Vector2(0, -2)], 4);
  assert.ok(round && Math.abs(round[0] - 1) < 1e-9 && Math.abs(round[1] - 2) < 1e-9);
});
