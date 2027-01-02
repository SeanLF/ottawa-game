import assert from "node:assert/strict";
import { test } from "node:test";
import { busCentre, cabSide } from "./bus-takeover.ts";

const bus = { x: 0, y: 0, z: 4, dx: 1, dy: 0, front: 2.6, rear: -9.65, wide: 2.55, v: 0 };
test("the front door and cab can be reached on a slow, present bus", () => {
  assert.deepEqual(cabSide(bus, 1.42, { x: 1.4, y: -2 }, 1), { x: 1.42, y: -1.275 });
  assert.ok(cabSide(bus, 1.42, { x: 1.4, y: 2 }, 1));
  assert.equal(cabSide(bus, 1.42, { x: -6, y: -2 }, 1), null);
  assert.equal(cabSide({ ...bus, v: 2 }, 1.42, { x: 1.4, y: -2 }, 1), null);
  assert.equal(cabSide(bus, 1.42, { x: 1.4, y: -2 }, 0.5), null);
});
test("taking the bus keeps its bumper in the same place", () => {
  const centre = busCentre(bus);
  assert.ok(Math.abs(centre.x + 6.125 - bus.front) < 1e-12);
  assert.equal(centre.x - 6.125, bus.rear);
  assert.equal(centre.z, bus.z);
});
