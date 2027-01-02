import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { chainPose } from "./chained-pose.ts";

test("a parentless bone sits at the hips and a child follows its parent's turn", () => {
  const above = [-1, 0],
    rest = [new Vector3(0, 0, 0), new Vector3(1, 0, 0)],
    turns = [new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), new Quaternion()],
    hips = new Vector3(3, 4, 5),
    posed = chainPose(above, rest, turns, hips);
  assert.deepEqual(posed.at[0].toArray(), [3, 4, 5]);
  assert.ok(Math.abs(posed.at[1].x - 3) < 1e-6);
  assert.ok(Math.abs(posed.at[1].z - 4) < 1e-6);
});
