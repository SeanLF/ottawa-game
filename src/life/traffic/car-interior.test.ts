import assert from "node:assert/strict";
import test from "node:test";
import { type BufferGeometry, FrontSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { BODY_SPECS, buildCarGeometry, CAR_PARTS, carCabin, carSeats } from "../../../vendor/slop-newyork/cars.js";
import { cabin, floorOf } from "./car-interior.ts";

type Spec = (typeof BODY_SPECS)[keyof typeof BODY_SPECS];
const material = new MeshBasicMaterial({ side: FrontSide });
const cars = Object.entries(BODY_SPECS).map(([id, spec]) => ({
  id,
  spec,
  closed: buildCarGeometry(spec, false),
  open: buildCarGeometry(spec, false, cabin(spec)),
}));
const places = (spec: Spec) =>
  carSeats(spec).flatMap(({ y, z, left, right }) => [left, right].map((x) => new Vector3(x, y, z)));
const cast = (geometry: BufferGeometry, from: Vector3, to: Vector3, far = 10) =>
  new Raycaster(from, to, 0, far).intersectObject(new Mesh(geometry, material));
const corners = (geometry: BufferGeometry) => {
  const at = geometry.getAttribute("position"),
    parts = geometry.getAttribute("partId"),
    index = geometry.index!.array;
  return Array.from({ length: index.length / 3 }, (_, i) => {
    const points = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, index[i * 3 + k]));
    return {
      part: parts.getX(index[i * 3]),
      points,
      key: `${parts.getX(index[i * 3])} ${points.map((p) => p.toArray().join()).join(" ")}`,
    };
  });
};

test("nothing closes the cabin between the roof and any seat", () => {
  for (const { id, spec, open } of cars)
    for (const seat of places(spec)) {
      const roof = carCabin(spec, seat.z).roofY - 0.1,
        from = new Vector3(seat.x, roof, seat.z);
      assert.equal(cast(open, from, new Vector3(0, -1, 0), roof - seat.y - 0.001).length, 0, id);
    }
});

test("every hip is above the floor and between the walls of the tub", () => {
  for (const { id, spec, open } of cars)
    for (const seat of places(spec)) {
      const floor = floorOf(spec),
        hip = seat.clone().setY(seat.y + 0.001);
      assert.ok(seat.y > floor, id);
      const below = cast(open, hip, new Vector3(0, -1, 0));
      assert.ok(
        below.some(({ point }) => Math.abs(point.y - floor) < 1e-4),
        `${id} floor`,
      );
      for (const side of [-1, 1])
        assert.ok(
          cast(open, hip, new Vector3(side, 0, 0)).some(({ point }) => Math.abs(point.x) > Math.abs(seat.x)),
          `${id} wall`,
        );
    }
});

test("a cabin costs at most 250 triangles", () => {
  for (const { id, closed, open } of cars) assert.ok((open.index!.count - closed.index!.count) / 3 <= 250, id);
});

test("opening a car removes only body triangles of the cabin's top", () => {
  for (const { id, spec, closed, open } of cars) {
    const kept = new Set(corners(open).map(({ key }) => key)),
      gone = corners(closed).filter(({ key }) => !kept.has(key));
    assert.ok(gone.length > 0, id);
    for (const { part, points } of gone) {
      assert.equal(part, CAR_PARTS.BODY, id);
      for (const { y, z } of points) {
        assert.ok(z > spec.cabin.deck - 0.1 && z < spec.cabin.cowl + 0.1, `${id} ${z}`);
        assert.ok(y > carCabin(spec, z).beltY - 0.05, `${id} ${y}`);
      }
    }
  }
});
