import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { ACTS, type Act, parts } from "./swings.ts";

const acts = Object.keys(ACTS) as Act[],
  up = new Vector3(0, 1, 0);
test("a recorded body stands upright: no trunk or head hangs upside down", () => {
  for (const act of acts)
    for (let k = 0; k < ACTS[act].frames; k += 1) {
      const { chest, head, low } = parts(act, k);
      for (const [name, q] of Object.entries({ chest, head, low }))
        assert.ok(up.clone().applyQuaternion(q).y > 0.6, `${act} ${k} ${name}`);
    }
});
test("a swing begins and ends in the ready stance, so that acts join without a jump", () => {
  const still = parts("ready", 0);
  for (const act of ["forehand", "backhand"] as const)
    for (const k of [0, ACTS[act].frames - 1]) {
      const { axis, hips } = parts(act, k);
      assert.ok(axis.distanceTo(still.axis) < 1e-6 && Math.abs(hips - still.hips) < 1e-6, `${act} ${k}`);
    }
  assert.ok(parts("raise", ACTS.raise.frames - 1).axis.distanceTo(still.axis) < 1e-6);
});
