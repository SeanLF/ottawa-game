import assert from "node:assert/strict";
import test from "node:test";
import { flight, type Stair } from "./stair-flight.ts";
import { bandsOf, painted } from "./stair-paint.ts";

const YORK: Stair[] = [
    {
      id: 785360078,
      wide: 5,
      sort: 2,
      n: 10,
      at: [102.81, 712.82, 71.19, 70.15, 105.84, 714.58, 70.16, 69.4, 108.26, 715.99, 69.52, 69.4],
    },
    {
      id: 785360075,
      wide: 5,
      sort: 2,
      n: 11,
      at: [126.75, 727.05, 66.29, 64.9, 130.61, 729.36, 64.91, 64.49, 132.06, 730.22, 64.51, 64.49],
    },
    {
      id: 785360077,
      wide: 5,
      sort: 2,
      n: 10,
      at: [117.57, 721.6, 68.64, 67.27, 121.45, 723.88, 67.29, 66.99, 122.51, 724.51, 66.99, 66.99],
    },
  ],
  [work] = painted,
  bands = bandsOf(YORK.map(flight)),
  coloured = bands.filter((b) => b.tone !== work.ground);
test("every riser of the three flights has one band, and the treads have none", () => {
  assert.equal(coloured.length, 31);
  for (const { corners } of bands) {
    assert.ok(Math.hypot(corners[0][0] - corners[3][0], corners[0][1] - corners[3][1]) < 1e-9);
    assert.ok(corners[3][2] - corners[0][2] > 0.1);
  }
});
test("the colours climb in their order from Sussex Drive to Mackenzie Avenue", () => {
  const order = coloured.map((b) => work.tones.indexOf(b.tone));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  assert.equal(new Set(order).size, work.tones.length);
  assert.ok(coloured.every((b, k) => !k || b.corners[0][2] >= coloured[k - 1].corners[0][2] - 0.02));
});
test("the paint lies on the side from which one climbs, not inside the stone", () => {
  const f = flight(YORK[1]),
    foot = f.cuts[0],
    way = [foot.ny, -foot.nx],
    along = (x: number, y: number) => (x - foot.x) * way[0] + (y - foot.y) * way[1];
  bandsOf([f])
    .filter((b) => b.tone !== work.ground)
    .forEach(({ corners: [a, b] }, k) => {
      const s = along((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      assert.ok(f.risers[k] - s > 0.005 && f.risers[k] - s < 0.03, `${k}: ${f.risers[k] - s}`);
    });
});
test("a stair of another street stays as it is", () => {
  assert.equal(bandsOf([flight({ ...YORK[0], id: 1 })]).length, 0);
});
