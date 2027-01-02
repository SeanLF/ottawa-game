import assert from "node:assert/strict";
import { test } from "node:test";
import { struck } from "./player-struck.ts";

const pose = { ride: "bike", x: 1, y: 2, z: 3, face: 4, goes: { x: 5, y: 6 } },
  steel = () => ({ steel: true, front: 1, rear: -1, wide: 2 }),
  self = {},
  weight = () => 90;

test("a thrown thing hits him only when he rides something of steel", () => {
  assert.equal(
    struck({ ...pose, ride: null }, steel, () => null, weight, self),
    null,
  );
  assert.equal(
    struck(
      pose,
      () => ({ ...steel(), steel: false }),
      () => null,
      weight,
      self,
    ),
    null,
  );
  assert.deepEqual(
    struck(pose, steel, () => null, weight, self),
    {
      of: self,
      model: "bike",
      x: 1,
      y: 2,
      z: 3,
      face: 4,
      vx: 5,
      vy: 6,
      front: 1,
      rear: -1,
      wide: 2,
      heavy: 90,
    },
  );
});

test("what he has loaded stands for him when there is a load", () => {
  assert.equal(struck(pose, steel, () => ({ of: "load", model: "crate" }), weight, self)?.model, "crate");
});
