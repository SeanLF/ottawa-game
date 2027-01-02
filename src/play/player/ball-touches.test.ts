import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { ballTouches } from "./ball-touches.ts";

test("ball touches point from each foot to its ball and keep the foot index", () => {
  const body = {
      names: ["ball_l", "foot_l", "ball_r", "foot_r"],
      parents: [-1, -1, -1, -1],
      rest: [new Vector3(0, 1, 0), new Vector3(0, 0, 0), new Vector3(0, 2, 0), new Vector3(0, 0, 0)],
    },
    kept = [3, 2, 1, 0];
  assert.deepEqual(
    ballTouches(body, kept, (list) => list.map((q) => +q.toFixed(5))),
    [
      [2, 0, 1, 0, 1],
      [0, 0, 2, 0, 2],
    ],
  );
});
