import assert from "node:assert/strict";
import { test } from "node:test";
import { leapt, pushed, under, WRECK, wears } from "./ram.ts";

const car = { front: 2.3, rear: -2.3, wide: 1.8 },
  at = { x: 10, y: 5, face: Math.PI / 2 };
test("a ram pushes forward and toward the nearer side, with sideways speed capped", () => {
  const front = { x: 10, y: 5, face: 0 };
  assert.deepEqual(pushed(front, { x: 12, y: 6 }, 5), [3.9000000000000004, 1.1]);
  assert.deepEqual(pushed(front, { x: 12, y: 4 }, 20), [15.600000000000001, -1.98]);
  assert.deepEqual(pushed(front, { x: 12, y: 5 }, 20), [15.600000000000001, 1.98]);
  const [x, y] = pushed(at, { x: 9, y: 7 }, 20);
  assert.ok(Math.abs(x + 1.98) < 1e-12 && Math.abs(y - 15.6) < 1e-12);
});
test("who stands before the bonnet is hit, who stands beside or behind it is not", () => {
  assert.deepEqual(
    [
      { x: 10, y: 7.5 },
      { x: 10.8, y: 6 },
      { x: 12, y: 6 },
      { x: 10, y: 3 },
      { x: 10, y: 12 },
    ].map((p) => under(at, car, 0, p)),
    [true, true, false, false, false],
  );
});
test("a child lands clear of the car, on the side it was nearer to", () => {
  for (const x of [9.2, 9.99, 10.4]) {
    const to = leapt(at, car, { x, y: 7 });
    assert.ok(!under(at, car, 3, to) && Math.sign(to.x - 10) === Math.sign(x - 10) && Math.abs(to.y - 7) < 1e-9);
  }
});
test("a car is a wreck after a few hard crashes, a truck takes twice as many, a bump of a bumper costs nothing", () => {
  const crashes = (build: "motor" | "heavy" | "light", v: number) => Math.ceil(WRECK / wears(build, v));
  assert.equal(wears("motor", 3), 0);
  assert.ok(
    crashes("motor", 14) === 3 && crashes("heavy", 14) >= 6 && crashes("light", 14) <= 3 && crashes("motor", 40) === 1,
  );
});
