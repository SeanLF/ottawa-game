import assert from "node:assert/strict";
import test from "node:test";
import { BEYOND, pieces } from "./cut.ts";

type Spot = [x: number, y: number];
const area = ([a, b, c]: Spot[]) => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
const mixed = (k: number) => {
  const s = Math.sin(k * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

test("a roof inside its block stays one piece", () => {
  assert.deepEqual(
    pieces(
      [
        [10, 10],
        [60, 10],
        [10, 60],
      ],
      0,
      0,
      128,
    ),
    [
      {
        side: 0,
        tris: [
          [
            [10, 10],
            [60, 10],
            [10, 60],
          ],
        ],
      },
    ],
  );
  assert.equal(
    pieces(
      [
        [-128, 0],
        [0, 0],
        [0, 128],
      ],
      -1,
      0,
      128,
    ).length,
    1,
  );
});
test("the pieces cover the roof exactly, keep its winding and stay within one block each", () => {
  for (let k = 0; k < 400; k += 1) {
    const tri = [0, 1, 2].map((q): Spot => [mixed(k * 6 + q * 2) * 300 - 90, mixed(k * 6 + q * 2 + 1) * 300 - 90]),
      all = pieces(tri, 0, 0, 128),
      sum = all.flatMap((p) => p.tris).reduce((s, t) => s + area(t), 0);
    assert.ok(Math.abs(sum - area(tri)) < 1e-6 * Math.max(1, Math.abs(area(tri))));
    for (const { side, tris } of all)
      for (const t of tris) {
        assert.ok(area(t) * Math.sign(area(tri)) > -1e-6);
        const cells = [0, 1].map((e) => [
          Math.floor(Math.min(...t.map((p) => p[e])) / 128 + 1e-6),
          Math.ceil(Math.max(...t.map((p) => p[e])) / 128 - 1e-6),
        ]);
        if (Math.abs(area(t)) > 1e-3) assert.ok(cells.every(([a, b]) => b - a <= 1));
        if (side === 0) assert.ok(t.every(([x, y]) => x > -1e-6 && y > -1e-6 && x < 128 + 1e-6 && y < 128 + 1e-6));
      }
  }
});
test("a piece knows the side it lies on, and a corner block counts as none", () => {
  assert.deepEqual(
    pieces(
      [
        [100, 100],
        [200, 100],
        [100, 200],
      ],
      0,
      0,
      128,
    )
      .map((p) => p.side)
      .sort(),
    [0, 1, 2, BEYOND],
  );
});
