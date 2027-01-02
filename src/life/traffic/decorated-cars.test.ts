import assert from "node:assert/strict";
import { test } from "node:test";
import { admitted, slowest } from "./decorated-cars.ts";
import traffic from "./traffic.json" with { type: "json" };

const market = { x: 344, y: 774, style: "today", out: 0 };
test("it drives downtown in today's city, one at a time, and is as rare as a fire truck", () => {
  assert.equal(admitted(1, market), 1);
  for (const no of [{ out: 1 }, { style: "old" }, { style: "cyberpunk" }, { x: 3000 }, { y: -2000 }])
    assert.equal(admitted(1, { ...market, ...no }), 0, JSON.stringify(no));
  assert.equal(traffic.cars.duty.decorated.share, traffic.cars.duty.firetruck.share);
});
test("it is slow, and nothing else is held back", () => {
  assert.ok(Math.abs(slowest("decorated") * 3.6 - 25) < 1e-9);
  assert.equal(slowest("sedan"), Infinity);
});
