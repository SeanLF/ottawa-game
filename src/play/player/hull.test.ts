import assert from "node:assert/strict";
import { test } from "node:test";
import { offBoxes } from "../../base/core/body-collision.ts";
import { hullOf } from "./hull.ts";
import { rows } from "./move.ts";

const meets = (ride: "truck" | "car" | "bike", ahead: number, aside: number): boolean =>
  hullOf(rows[ride]).some(([nose, wide]) => {
    const [x, y] = offBoxes([{ x: ahead, y: aside, dx: 1, dy: 0, front: 2.3, rear: -2.3, wide: 1.6 }], nose, 0, wide);
    return x !== nose || y !== 0;
  });
test("the corner of a fire truck hits the car beside its middle line, which it used to drive through", () => {
  assert.ok(meets("truck", 5.4, 1.4) && meets("truck", 5.4, -1.4) && meets("truck", 5.8, 0));
  assert.ok(meets("truck", -5.4, 1.2), "its tail too");
});
test("a truck passes a car in the next lane, and a bike fits between two rows", () => {
  assert.ok(!meets("truck", 0, 3.2) && !meets("car", 0, 3) && !meets("bike", 0, 1.3));
});
