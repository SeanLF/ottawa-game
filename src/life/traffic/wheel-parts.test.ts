import assert from "node:assert/strict";
import { test } from "node:test";
import { partsOf, wheelParts } from "./wheel-parts.ts";

test("wheel animation uses tyre radius even when its centre sits at another height", () => {
  const [fixed, rearSteer, blade] = wheelParts({
    wheels: [
      [-1, 0.6, 2, 0.5],
      [1, 0.65, -2, 0.4],
    ],
    parts: [
      [1, -1, 0.6, 2],
      [2, 1, 0.65, -2],
      [13, 0, 0.2, 3],
    ],
  });
  assert.deepEqual(fixed, { at: [-1, 0.6, 2], radius: 0.5, steer: false });
  assert.deepEqual(rearSteer, { at: [1, 0.65, -2], radius: 0.4, steer: true });
  assert.equal(blade, null);
  assert.deepEqual(
    wheelParts({
      parts: [
        [7, 0, 0.32, 0.65],
        [6, 0, 0.32, 0.65],
      ],
    }),
    [{ at: [0, 0.32, 0.65], radius: 0.32, steer: true }, null],
  );
  assert.deepEqual(
    partsOf({
      wheels: [
        [-0.8, 0.4, 1.2, 0.4],
        [0.8, 0.4, -1.2, 0.4],
      ],
    }),
    [
      [2, -0.8, 0.4, 1.2],
      [1, 0.8, 0.4, -1.2],
    ],
  );
});
