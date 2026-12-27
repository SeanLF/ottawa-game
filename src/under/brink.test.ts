import assert from "node:assert/strict";
import { test } from "node:test";
import { lips, rim } from "./brink.ts";

/** Two triangles of the ground, cut away from x = 1.3 on; the hole lies to the right of that line. */
const left = [0, 0, 1.3, 0, 0, 2, 1.3, 0, 1.3, 0.7, 0, 2, 1.3, 0.7, 1.3, 2, 0, 2];
test("only the edge along the hole is its rim, not the lines where the ground goes on", () => {
  const all = rim(left);
  assert.deepEqual(
    all.map(([a, b]) => [a[0], b[0]]),
    [
      [1.3, 1.3],
      [1.3, 1.3],
    ],
  );
  assert.deepEqual(all.flatMap((e) => e.map((p) => p[1])).sort(), [0, 0.7, 0.7, 2]);
  assert.ok(
    all.every(([a, b]) => b[1] > a[1]),
    "the hole is on the right",
  );
  assert.equal(rim(left.slice(0, 6).concat([2, 0, 1.3, 0.7, 1.3, 0])).length > 0, true);
});
test("ground over a step gets a side down to it, and ground below or beside the stair gets none", () => {
  const side = (floor: number | null) =>
    lips(
      left,
      100,
      200,
      () => 71,
      (x) => (x > 101.3 ? floor : null),
    );
  assert.deepEqual(
    side(70.4).map(({ top, foot }) => [top, foot]),
    [
      [
        [71, 71],
        [70.4, 70.4],
      ],
      [
        [71, 71],
        [70.4, 70.4],
      ],
    ],
  );
  assert.deepEqual([side(71.2), side(null)], [[], []]);
});
test("the ground over the mouth of a tunnel gets no side, or the tunnel would be walled up", () => {
  const mouth = (tunnel: (x: number) => number | null) =>
    lips(
      left,
      100,
      200,
      () => 70,
      (x) => (x > 101.3 ? 66.4 : null),
      tunnel,
    ).length;
  assert.deepEqual(
    [mouth(() => null), mouth((x) => (x < 101.3 ? 66.4 : null)), mouth((x) => (x > 101.3 ? 66.4 : null))],
    [2, 0, 2],
  );
});
