import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { bodiesOf, bodyAt, nameOf } from "./tap-target-names.ts";

const signs: Sign[][] = [
  [
    [0, 0, 6, 0, 60, 14, "Brentwood Appliance Service", "shop"],
    [6, 0, 12, 0, 60, 14, "Second Cup", "coffee_shop"],
  ],
];
const around = {
  signs,
  called: (own: number) => (own === 7 ? "Centre Block" : ""),
  street: (x: number) => (x < 100 ? "Slater Street" : ""),
};
test("a wall is told by the shop behind it, then by its building, then by its street", () => {
  assert.equal(nameOf({ x: 3, y: 0.1, z: 62, on: "wall", building: 1 }, around), "Brentwood Appliance Service");
  assert.equal(nameOf({ x: 8, y: -0.1, z: 62, on: "wall", building: 1 }, around), "Second Cup");
  assert.equal(nameOf({ x: 3, y: 0, z: 75, on: "wall", building: 7 }, around), "Centre Block");
  assert.equal(nameOf({ x: 3, y: 0, z: 75, on: "wall", building: 1 }, around), "Building on Slater Street");
  assert.equal(nameOf({ x: 300, y: 0, z: 75, on: "roof", building: null }, around), "Building");
});
test("the ground is told by its street, and the sky has no name", () => {
  assert.equal(nameOf({ x: 3, y: 5, z: 60, on: "ground" }, around), "Slater Street");
  assert.equal(nameOf({ x: 300, y: 5, z: 60, on: "ground" }, around), "");
  assert.equal(nameOf({ x: 3, y: 5, z: 90, on: "nothing" }, around), "");
});
test("the nearest body under the pointer is meant, turned the way it drives, and not one behind a wall", () => {
  const long = { front: 2.2, rear: -2.2, wide: 1.8 },
    all = bodiesOf(
      [
        { x: 0, y: 20, dx: 0, dy: 1, fleet: "cars", ...long },
        { x: 0, y: 40, dx: 1, dy: 0, fleet: "ploughs", ...long },
      ],
      [],
      [{ x: 5, y: 20, face: 0, size: 1 }],
      () => 60,
    );
  const from = (x: number) => new THREE.Ray(new THREE.Vector3(x, 61, 0), new THREE.Vector3(0, 0, -1));
  const car = bodyAt(from(0), all, 100);
  assert.equal(car?.says, "Car");
  assert.ok(Math.abs((car?.far ?? 0) - 17.8) < 1e-6);
  assert.equal(bodyAt(from(1.5), all, 100)?.says, "Snow plough");
  assert.equal(bodyAt(from(5), all, 100)?.says, "Person");
  assert.equal(bodyAt(from(0), all, 10), null);
});
test("a pin at eye height on a truck is on the truck, not on the street behind it", () => {
  const [truck] = bodiesOf(
    [{ x: 0, y: 6, dx: 0, dy: -1, front: 4, rear: -4, wide: 2.4, fleet: "cars", model: "truck", tall: 3.76 }],
    [],
    [],
    () => 60,
  );
  assert.equal(
    bodyAt(new THREE.Ray(new THREE.Vector3(0, 61.7, 0), new THREE.Vector3(0, 0, -1)), [truck], 90)?.says,
    "Truck",
  );
});
