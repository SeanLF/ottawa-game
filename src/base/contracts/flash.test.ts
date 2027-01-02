import assert from "node:assert/strict";
import { test } from "node:test";
import { beaconsOf, flashOf, turningOf } from "./vehicles.ts";

test("police, fire and ambulance flash a light bar, because only work trucks carry a turning lamp", () => {
  for (const id of ["police-suv", "guard-suv", "firetruck", "ambulance"]) {
    assert.equal(flashOf(id), "bar");
    assert.ok(beaconsOf(id)?.length);
    assert.equal(turningOf(id, [[0, 1, 2]]), undefined);
  }
  assert.equal(flashOf("schoolbus"), "stop");
  assert.deepEqual(turningOf("tow-truck", undefined), beaconsOf("tow-truck"));
  assert.deepEqual(turningOf("plough", [[0, 1, 2]]), [[0, 1, 2]]);
});
