import assert from "node:assert/strict";
import { test } from "node:test";
import { front, landing, shut } from "./ramp-landings.ts";

const box = (west: number, south: number, east: number, north: number) => (x: number, y: number) =>
  x > west && x < east && y > south && y < north;
const museum = box(-60, -40, 60, 40),
  shaft = box(-8, -8, 8, 8),
  building = (x: number, y: number) => museum(x, y) && !shaft(x, y);
test("nobody is set down in a shaft with walls all round, however roomy it is", () => {
  assert.equal(shut(building, 0, 0), true);
  const [x, y] = landing(building, 0, 0);
  assert.equal(museum(x, y), false);
  assert.equal(shut(building, x, y), false);
});
test("a yard with a way out is open ground", () => {
  const yard = (x: number, y: number) => building(x, y) && !(Math.abs(x) < 2 && y > 0);
  assert.equal(shut(yard, 0, 0), false);
  assert.deepEqual(landing(yard, 0, 0), [0, 0]);
});
test("a place inside a building is seen from its street, however far the street is", () => {
  const from = front(building, [[-300, -120, 300, -120]], { x: 0, y: 0 });
  assert.ok(from && from.y < -40 && from.y >= -120 && Math.abs(from.x) < 5, JSON.stringify(from));
});
test("the street behind another building gives way to the one with a free view", () => {
  const other = box(-80, -110, 80, -60),
    both = (x: number, y: number) => building(x, y) || other(x, y),
    from = front(
      both,
      [
        [-300, -120, 300, -120],
        [-300, 130, 300, 130],
      ],
      { x: 0, y: 0 },
    );
  assert.ok(from && from.y > 40, JSON.stringify(from));
});
test("a place on open ground is seen from close by, not from a street far away", () => {
  const from = front(() => false, [[-300, -120, 300, -120]], { x: 0, y: 0 });
  assert.ok(from && Math.abs(Math.hypot(from.x, from.y) - 15) < 0.01, JSON.stringify(from));
});
test("without a street near there is no front", () =>
  assert.equal(front(building, [[900, 0, 900, 300]], { x: 0, y: 0 }), null));
