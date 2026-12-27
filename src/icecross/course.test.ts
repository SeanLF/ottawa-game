import assert from "node:assert/strict";
import { test } from "node:test";
import { gateOf } from "../water/crossing.ts";
import type { Row } from "../water/locks.ts";
import { flowing, track } from "./course.ts";
import ground from "./ground.json" with { type: "json" };

const { plan } = track,
  DECK = 0.35,
  ice = Array.from({ length: Math.floor(track.long) - 3 }, (_, k) => k + 3);
/** The gates that the track crosses, as the served blocks have them. */
const GATES = (
  [
    [-21.68, 565.85, -15.65, 573.45, 54.26, 51.26, 54.76, 51.76],
    [-53.4, 591.04, -47.37, 598.63, 51.26, 48.73, 51.76, 51.49],
    [-85.11, 616.22, -79.08, 623.82, 48.73, 46.2, 51.49, 46.7],
    [-116.83, 641.41, -110.8, 649, 46.2, 43.88, 46.7, 46.63],
    [-148.55, 666.59, -142.51, 674.19, 43.88, 41.55, 46.63, 46.63],
  ] as const
).map(
  ([ax, ay, bx, by, high, low, above, below]): Row => [ax, ay, bx, by, 0.7832, -0.6218, high, low, above, below, 1],
);

test("the ice never sinks into the ground", () => {
  for (const s of ice) {
    const { half } = track.at(s),
      k = s / 2,
      a = ground[Math.floor(k)],
      b = ground[Math.min(ground.length - 1, Math.ceil(k))];
    for (const [n, d] of [
      [0, half],
      [1, 0],
      [2, -half],
    ] as const)
      assert.ok(
        track.top(s, d) - (a[n] + b[n]) / 2 > 0.25,
        `${s} m, ${d.toFixed(1)}: ${track.top(s, d) - (a[n] + b[n]) / 2}`,
      );
  }
});
test("whoever walks over a gate of the locks has room for his head under the track", () => {
  for (const row of GATES) {
    const g = gateOf(row),
      at = track.near(g.mitre[0], g.mitre[1], 2);
    assert.ok(at);
    for (let s = at.s - 1.5; s <= at.s + 1.5; s += 0.5)
      assert.ok(track.top(s, 0) - DECK - g.stone > 2.05, `${at.s.toFixed(0)}: ${track.top(s, 0) - DECK - g.stone}`);
  }
});
test("the first gate and the distance to the next are where the plan says", () => {
  GATES.forEach((row, k) => {
    const at = track.near((row[0] + row[2]) / 2, (row[1] + row[3]) / 2, 2);
    assert.ok(at && Math.abs(at.s - plan.locks.first - k * plan.locks.each) < 0.3, `${at?.s}`);
  });
});
test("it falls more than 30 m, one bend turns it back, and nowhere is it steeper than 1 in 2", () => {
  assert.ok(track.top(0, 0) - track.top(track.long, 0) > 30);
  assert.ok(Math.abs(track.at(track.long).way - track.at(0).way) > 2.6);
  for (const s of ice)
    assert.ok(Math.abs(track.slopes(s, 0).along) < 0.5 || s >= track.long - 1, `${s}: ${track.slopes(s, 0).along}`);
});
test("a spot on the ice is found again, and one beside it is not", () => {
  for (const s of ice) {
    const { half } = track.at(s);
    for (const d of [-half + 0.1, 0, half - 0.1]) {
      const p = track.near(...track.spot(s, d), 0);
      assert.ok(p && Math.abs(p.s - s) < 0.1 && Math.abs(p.d - d) < 0.05, `${s} ${d} ${p?.s} ${p?.d}`);
    }
    assert.equal(track.near(...track.spot(s, half + 1.4), 1), null);
  }
});
test("it keeps 70 m from the War Memorial", () => {
  for (const s of ice) {
    const { x, y } = track.at(s);
    assert.ok(Math.hypot(x - 95, y - 374) > 70);
  }
});
test("a curve through heights stays between its neighbours", () => {
  const f = flowing([
    [0, 5],
    [4, 5],
    [9, 1],
    [10, 0],
  ]);
  for (let s = 0; s < 4; s += 0.1) assert.ok(Math.abs(f(s) - 5) < 1e-9);
  for (let s = 4; s <= 10; s += 0.1) assert.ok(f(s) <= f(s - 0.1) + 1e-9 && f(s) >= 0);
});
