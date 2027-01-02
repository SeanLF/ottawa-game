import assert from "node:assert/strict";
import { test } from "node:test";
import { firstMet } from "./first-hit.ts";
import { everyVehicle, type Hull } from "./vehicle-list.ts";

const car = { x: 10, y: 0, z: 0, dx: 0, dy: 1, front: 2, rear: -2, wide: 2, tall: 1.5 },
  bus = { x: 20, y: 0, z: 0, dx: 0, dy: 1, front: 5, rear: -5, wide: 2.6, tall: 3.2 };
const shot = (vehicles: readonly Hull[], x: number, z: number) =>
  firstMet({ from: [x, 0, z], way: [1, 0, 0], reach: 40, cars: vehicles });
test("a parked car stops a ball", () => {
  const vehicles = everyVehicle({ parked: [car] }),
    hit = shot(vehicles, 0, 0.6);
  assert.equal(hit?.of, "car");
  assert.ok(hit?.of === "car" && hit.far < 10);
});
test("a bus stops a ball", () => {
  const vehicles = everyVehicle({ buses: [bus] }),
    hit = shot(vehicles, 14, 1.5);
  assert.equal(hit?.of, "car");
  assert.ok(hit?.of === "car" && hit.far < 6);
});
test("driving, parked, bus and winter vehicles all come from the one list", () => {
  const all = everyVehicle({
    rides: [{ ...car, x: 1 }],
    parked: [{ ...car, x: 2 }],
    buses: [{ ...bus, x: 3 }],
    machines: [{ ...car, x: 4 }],
  });
  assert.deepEqual(
    all.map((v) => v.x),
    [1, 2, 3, 4],
  );
});
test("a parked entry without a car box, such as a bicycle or yard car, still stops a ball", () => {
  const lot = {
    x: 10,
    y: 0,
    z: 0,
    face: Math.PI / 2,
    model: "bike-city",
    kind: 0,
    yard: { list: [{ id: "bike-city", front: 1, rear: -1, wide: 0.8, tall: 1.4 }] },
  };
  const vehicles = everyVehicle({ parked: [lot] }),
    hit = shot(vehicles, 0, 0.6);
  assert.equal(hit?.of, "car");
  assert.ok(hit?.of === "car" && hit.far < 10);
});
