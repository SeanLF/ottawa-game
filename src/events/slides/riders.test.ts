import assert from "node:assert/strict";
import { test } from "node:test";
import { HILL, hillAt } from "./hill.ts";
import { goes, laneAt, riders } from "./riders.ts";

const hill = hillAt({ x: 100, y: -40, turn: 0.7 }, () => 44);
assert.ok(hill);
const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
test("in ten minutes everybody comes down many times, never two in one lane, and all stay on the hill", () => {
  const chance = lots(7),
    all = riders(12, chance),
    runs = all.map(() => 0);
  for (let t = 0; t < 600; t += 1 / 30) {
    const was = all.map((r) => r.phase);
    goes(all, hill, null, 1 / 30, chance);
    all.forEach((r, k) => {
      if (r.phase === "slides" && was[k] === "waits") runs[k] += 1;
      assert.ok(
        r.u > HILL.back && r.u < HILL.end && r.v > HILL.sides[0] && r.v < HILL.sides[1],
        `${k} is at ${r.u}, ${r.v}`,
      );
    });
    for (let lane = 0; lane < HILL.lanes.length; lane += 1)
      assert.ok(all.filter((r) => r.lane === lane && r.phase === "slides").length <= 1);
  }
  assert.ok(Math.min(...runs) >= 4, runs.join());
});
test("nobody starts in the lane in which he is", () => {
  const chance = lots(3),
    all = riders(4, chance);
  for (let t = 0; t < 20; t += 1 / 30) {
    goes(all, hill, 2, 1 / 30, chance);
    assert.ok(!all.some((r) => r.phase === "slides" && r.lane === 2));
  }
  assert.equal(laneAt(10, 1.4), 2);
  assert.equal(laneAt(-2, 1.4), null);
});
