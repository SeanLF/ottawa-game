import assert from "node:assert/strict";
import { test } from "node:test";
import { floorsOf } from "./approach.ts";
import { type Blueprint, placed, planOf } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { lanes } from "./lanes.ts";
import { riseOf } from "./plan.ts";

const STEP = 0.1,
  HOP = 0.1;
for (const h of HALLS.filter((one) => one.approach && !one.approach.within)) {
  const { floors } = h.approach as NonNullable<Blueprint["approach"]>,
    highest = (x: number, y: number): number | null =>
      floors
        .filter(({ box: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1)
        .reduce<number | null>((top, f) => Math.max(top ?? -Infinity, riseOf(f, x, y)), null);
  test(`${h.name}: he walks up to the door without a hop`, () => {
    let last = highest(0, 0);
    assert.ok(last !== null && Math.abs(last) < 0.02, "the door stands over the landing");
    for (let y = 0; y > floors.reduce((low, f) => Math.min(low, f.box[1]), 0) + STEP; y -= STEP)
      for (const x of [-1.5, 0, 1.5]) {
        const z = highest(x, y);
        assert.ok(z !== null, `a hole at ${x}, ${y.toFixed(1)}`);
        if (x === 0) {
          assert.ok(Math.abs(z - (last as number)) < HOP, `a hop at ${y.toFixed(1)}`);
          last = z;
        }
      }
  });
  test(`${h.name}: the city finds the same height in the grid of a floor as in its data`, () => {
    const { page } = placed(h);
    for (const [
      k,
      {
        grid: { x: x0, y: y0, n, z },
        rings: [ring],
      },
    ] of floorsOf(h).entries()) {
      const {
        box: [ax, ay, bx, by],
      } = floors[k];
      for (const [x, y] of [
        [ax, ay],
        [bx, by],
        [(ax + bx) / 2, (ay + by) / 2],
      ]) {
        const [px, py] = page([x, y]),
          u = (px - x0 - 0.5) / 2,
          v = (py - y0 - 0.5) / 2,
          i = Math.floor(u),
          j = Math.floor(v),
          at = (a: number, b: number): number => z[b * n + a],
          got =
            (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) +
            (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
        assert.ok(u >= 0 && v >= 0 && i + 1 < n && (j + 1) * n + i + 1 < z.length, "the grid is too small");
        assert.ok(Math.abs(got - h.street - riseOf(floors[k], x, y)) < 0.02);
      }
      assert.deepEqual(ring[0], ring[ring.length - 1]);
    }
  });
}
/** The way to the door and in: from the foot of a flight beside it round the corner of the landing, or from the street between the pillars of the porch. */
const WAYS: Record<string, [number, number][]> = {
  west: [
    [-4.2, -2.9],
    [-1.4, -3.4],
    [0, -3.4],
    [0, 0.6],
  ],
  chateau: [
    [1.2, -14.4],
    [1.2, -12],
    [0, -6],
    [0, 0.6],
  ],
};
/** Where stone holds him: from a place towards another one, of which he stays so many metres away. */
const HELD: Record<string, [from: [number, number], to: [number, number], least: number]> = {
  west: [[-3, -2.9], [-3, -6], 2.2],
  chateau: [[-1.6, -14.3], [-1.6, -10], 3.7],
};
for (const h of HALLS.filter((one) => one.approach?.within))
  test(`${h.name}: he comes over what stands before the door and in, and its stone holds him`, () => {
    const { page, own } = placed(h),
      door = lanes(planOf(h)),
      [first, ...rest] = WAYS[h.id];
    let [x, y] = page(first),
      z = h.street + (h.door.porch?.foot ?? 0) - h.street;
    const go = (tx: number, ty: number, most = 200): number => {
      let n = 0;
      for (; n < most && Math.hypot(tx - x, ty - y) > STEP; n += 1) {
        const far = Math.hypot(tx - x, ty - y),
          lane = door.lane(x, y, z);
        assert.ok(lane, `no way at ${own(x, y).map((v) => v.toFixed(1))}`);
        [x, y] = lane.hold(x + ((tx - x) / far) * STEP, y + ((ty - y) / far) * STEP);
        const next = lane.floor(x, y);
        assert.ok(
          Math.abs(next - z) < HOP * 2,
          `a hop of ${(next - z).toFixed(2)} at ${own(x, y).map((v) => v.toFixed(1))}`,
        );
        z = next;
      }
      return n;
    };
    for (const p of rest) assert.ok(go(...page(p)) < 200, `he never comes to ${p}`);
    assert.equal(door.within(x, y, z), h.door.level);
    const [from, to, least] = HELD[h.id],
      low = Math.min(0, ...(h.approach?.floors ?? []).flatMap((f) => f.up));
    [x, y] = page(from);
    z = door.lane(x, y, h.street + low / 2)?.floor(x, y) ?? 0;
    go(...page(to), 60);
    const [a, b] = own(x, y);
    assert.ok(Math.hypot(a - to[0], b - to[1]) > least, "he walks through the stone");
  });
