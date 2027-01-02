import assert from "node:assert/strict";
import { test } from "node:test";
import { KINDS, offPlane, REACH } from "./helicopter-kinds.ts";

test("a parked plane offers itself from under its wing and from beside its engines, not from across the stand", () => {
  assert.ok(offPlane(0, 3.94, 7) < REACH, "where he stood at YOW and nothing was offered");
  for (const kind of KINDS.keys())
    for (const [ahead, aside, half, wide] of KINDS[kind].low)
      assert.ok(offPlane(kind, ahead + half + 1, aside + wide / 2 + 1) < REACH, `${kind} at ${ahead}, ${aside}`);
  assert.ok(offPlane(0, 10, 25) > REACH);
});
test("every kind that stands at the airport can be taken and stops him", () => {
  assert.equal(KINDS.length, 7);
  for (const kind of KINDS.keys()) assert.ok(KINDS[kind].low.length > 0 && offPlane(kind, 0, 3) < REACH);
});
