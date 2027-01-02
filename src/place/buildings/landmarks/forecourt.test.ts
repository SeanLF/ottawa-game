import assert from "node:assert/strict";
import test from "node:test";
import { forecourt, TOP, treadAt } from "./forecourt.ts";
import { sheet } from "./mesh-sheet.ts";

test("the terrace before the Supreme Court is level within 5 cm, from the door to the head of the steps", () => {
  for (let u = -16; u <= 16; u += 0.5)
    for (let d = 0.2; d <= 6.3; d += 0.3) assert.ok(Math.abs((treadAt(u, d) ?? 0) - TOP) < 0.05, `${u} ${d}`);
});

test("the steps go down to the ground in rises a person can climb", () => {
  let last = TOP;
  for (let d = 6.4; d < 11; d += 0.05) {
    const z = treadAt(0, d) ?? 0;
    assert.ok(z <= last && last - z < 0.2, `${d}: ${last} to ${z}`);
    last = z;
  }
  assert.equal(last, 0);
});

test("the far forecourt is light", () => {
  const s = sheet(-673, 115);
  forecourt(s, -673, 115, false);
  assert.ok(s.heap.solid.index.length / 3 < 500);
});
