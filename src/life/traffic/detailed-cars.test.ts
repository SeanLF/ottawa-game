import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Vector3 } from "three";
import { BODY_SPECS, buildCarGeometry, buildLightbarGeometry, CAR_PARTS } from "../../../vendor/slop-newyork/cars.js";
import {
  fallbackModel,
  fineBrake,
  fineLamps,
  finePaint,
  fineSlot,
  roadWidth,
  shellFit,
  trafficModels,
} from "./detailed-car-rules.ts";
import kinds from "./detailed-cars.json" with { type: "json" };

test("only a visible near mapped car with intact paint goes to the fine layer", () => {
  const near = new Map([[2, "sedan"]]);
  assert.equal(fineSlot(true, 0, 2, near), "sedan");
  assert.equal(fineSlot(false, 0, 2, near), undefined);
  assert.equal(fineSlot(true, 0, 3, near), undefined);
  assert.equal(fineSlot(true, 0, 4, near), undefined);
  assert.equal(fineSlot(true, -1, 2, near), undefined);
});

test("fine paint matches the squared channels of the batched paint code", () => {
  for (const paint of [0xff8001, -0xff8002]) {
    assert.equal(finePaint(paint, 16), 1);
    assert.equal(finePaint(paint, 8), (128 / 255) ** 2);
    assert.equal(finePaint(paint, 0), (1 / 255) ** 2);
  }
});

test("braking and lamp faults use independent parts of the batched lamp state", () => {
  assert.equal(fineBrake(-1), 0);
  assert.equal(fineBrake(Math.fround(0.6)), 0);
  assert.equal(fineBrake(Math.fround(1.2)), 1);
  assert.equal(fineLamps(-1), 0);
  assert.equal(fineLamps(0), 0b1111);
  assert.deepEqual(
    [0.1, 1.2, 0.3, 1.4, 0.5, 1.6].map((mark) => fineLamps(Math.fround(mark))),
    [0b1110, 0b1101, 0b1011, 0b0111, 0b1100, 0b0011],
  );
});

test("each detailed shell matches the indexed body bounds within 10 cm, excluding mirrors", () => {
  for (const [id, { spec, shell, ...fit }] of Object.entries(kinds)) {
    const style = { ...BODY_SPECS[spec as keyof typeof BODY_SPECS], ...fit },
      body = buildCarGeometry(style, false),
      scale = new Vector3().fromArray("scale" in fit ? fit.scale : [1, 1, 1]),
      positions = body.getAttribute("position"),
      parts = body.getAttribute("partId"),
      bounds = new Box3(),
      point = new Vector3();
    for (const index of body.index!.array)
      if (parts.getX(index) !== CAR_PARTS.MIRROR)
        bounds.expandByPoint(point.fromBufferAttribute(positions, index).multiply(scale));
    if ("beacons" in fit) {
      const bar = buildLightbarGeometry(style);
      bar.computeBoundingBox();
      const lens = bar.boundingBox!;
      for (const at of fit.beacons) assert.ok(lens.containsPoint(point.fromArray(at)));
      bounds.union(lens);
    }
    assert.ok(Math.abs(bounds.max.z - shell.front) <= 0.1, id);
    assert.ok(Math.abs(bounds.min.z - shell.rear) <= 0.1, id);
    assert.ok(Math.abs(bounds.max.x - bounds.min.x - shell.wide) <= 0.1, id);
    assert.ok(Math.abs(bounds.max.y - shell.tall) <= 0.1, id);
  }
});

test("traffic synthesizes a pickup with a resized SUV fallback and the detailed footprint", () => {
  const suv = { id: "suv", front: 2.6, rear: -2.6, tall: 1.8, wide: 2, file: "old-suv" },
    road = trafficModels([suv]),
    pickup = road[1],
    { x, y, z, shift } = shellFit(suv, pickup);
  assert.equal(pickup.id, "pickup");
  assert.equal(pickup.file, suv.file);
  assert.deepEqual(pickup, fallbackModel([suv], "pickup"));
  assert.ok(Math.abs(suv.front * z + shift - pickup.front) < 1e-8);
  assert.ok(Math.abs(suv.rear * z + shift - pickup.rear) < 1e-8);
  assert.ok(Math.abs(suv.tall * y - pickup.tall) < 1e-8);
  assert.ok(Math.abs(suv.wide * x - roadWidth(pickup)) < 1e-8);
  assert.equal(roadWidth(suv), 1.7);
});
