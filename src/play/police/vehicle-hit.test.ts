import assert from "node:assert/strict";
import { test } from "node:test";
import { harm, health } from "./health.ts";
import { struck } from "./vehicle-hit.ts";

const car = { x: 0, y: 0, z: 0, dx: 1, dy: 0, front: 2.3, rear: -2.3, wide: 1.8, v: 13 },
  still = { vx: 0, vy: 0 };
test("a car that meets him with its front throws him ahead of it; one that creeps or passes beside him does not", () => {
  const blow = struck(car, { x: 2.5, y: 0.2, ...still });
  assert.ok(blow && blow.vx > 6 && blow.vx < car.v && blow.up > 2);
  assert.equal(struck({ ...car, v: 1.5 }, { x: 2.5, y: 0, ...still }), null);
  assert.equal(struck(car, { x: 2.5, y: 2.1, ...still }), null);
  assert.equal(struck(car, { x: 5, y: 0, ...still }), null);
});
test("the side of a bus pushes him away from it, and hurts less than its front", () => {
  const bus = { ...car, front: 6, rear: -6, wide: 2.6, v: 12 },
    front = struck(bus, { x: 6.1, y: 0, ...still }),
    flank = struck(bus, { x: 0, y: -1.4, ...still });
  assert.ok(front && flank && flank.vy < -1 && flank.speed < front.speed / 2);
});
test("in town a car costs him half his health and more, and a train all of it", () => {
  assert.ok(harm("struck", 13) > health.full * 0.4 && harm("struck", 13) < health.full);
  assert.ok(harm("struck", 25) >= health.full && harm("struck", 3) < 5);
});
