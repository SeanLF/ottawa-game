import assert from "node:assert/strict";
import { test } from "node:test";
import { onCar, onPost } from "./cover-hits.ts";

const car = { x: 10, y: 0, z: 0, dx: 0, dy: 1, front: 2.2, rear: -2.2, wide: 1.8, tall: 1.5 };
test("a ball meets the side of a car that stands across, and the paint faces the shooter", () => {
  const met = onCar([0, 0, 0.6], [1, 0, 0], 30, car);
  assert.ok(met && Math.abs(met.far - 9.1) < 1e-9);
  assert.deepEqual(
    met.normal.map((v) => Math.round(v)),
    [-1, 0, 0],
  );
});
test("over the bonnet a ball flies on, at the cabin it stops, and too short a flight meets nothing", () => {
  assert.equal(onCar([0, 2, 1.3], [1, 0, 0], 30, car), null);
  assert.ok(onCar([0, -0.5, 1.3], [1, 0, 0], 30, car));
  assert.equal(onCar([0, 0, 0.6], [1, 0, 0], 5, car), null);
});
test("a trunk stops a ball, a bench only a low one", () => {
  const tree = { x: 5, y: 0.1, r: 0.3, skirt: undefined },
    bench = { x: 5, y: 0, r: 0.4 };
  assert.ok(onPost([0, 0, 1.5], [1, 0, 0], 9, tree, 0));
  assert.equal(onPost([0, 0, 1.5], [1, 0, 0], 9, bench, 0), null);
  assert.ok(onPost([0, 0, 0.5], [1, 0, 0], 9, bench, 0));
  assert.equal(onPost([0, 0, 1.5], [1, 0, 0], 3, tree, 0), null);
});
