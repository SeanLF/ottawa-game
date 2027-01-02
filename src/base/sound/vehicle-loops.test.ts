import assert from "node:assert/strict";
import test from "node:test";
import events from "./events.json" with { type: "json" };
import rows from "./vehicle-loops.json" with { type: "json" };
import { nearestRamp, runs } from "./vehicle-loops.ts";

test("a skater who stands makes no sound, and glides louder the faster they go", () => {
  const row = rows.skates;
  assert.equal(runs(row, 0.5), 0);
  assert.ok(runs(row, 3) > 0.2 && runs(row, 3) < runs(row, 7) && runs(row, 30) === 1);
});
test("every ride without an engine has recordings for what it does", () => {
  for (const row of Object.values(rows)) {
    assert.ok(row.runs in events, row.runs);
    assert.ok(row.stops in events, row.stops);
  }
});
test("he hears the escalator beside him, not the one on another floor", () => {
  const ramps = [
    { levels: [0, 1] as [number, number], low: [0, 0] as [number, number], high: [10, 0] as [number, number] },
    { levels: [1, 2] as [number, number], low: [0, 3] as [number, number], high: [10, 3] as [number, number] },
  ];
  assert.equal(nearestRamp(ramps, 5, 4, 0)?.far, 4);
  assert.equal(nearestRamp(ramps, 5, 4, 1)?.far, 1);
  assert.equal(nearestRamp(ramps, 5, 4, 3), null);
});
