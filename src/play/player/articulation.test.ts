import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAt } from "../../base/core/body-collision.ts";
import { articulatedAngle } from "./articulation.ts";

const from = { x: 0, y: 0, face: 0 };
const clear = { walls: [], boxes: [], body: bodyAt(0, 0, 1.7), solid: () => false };

test("the back of the bus can roll straight or keep a turn when the street is open", () => {
  assert.equal(articulatedAngle(from, { ...from, x: 1 }, 0, clear), 0);
  const bend = articulatedAngle(from, { ...from, y: 1 }, 0, clear);
  assert.ok(bend !== null && Math.abs(bend - 1 / 5.6) < 1e-12);
});

test("the back of the bus can come out of an overlap but cannot move deeper into it", () => {
  const ground = {
    ...clear,
    boxes: [{ x: -13.6, y: 0, dx: 1, dy: 0, front: 0.5, rear: -0.5, wide: 3 }],
  };
  assert.equal(articulatedAngle(from, { ...from, x: 0.25 }, 0, ground), 0);
  assert.equal(articulatedAngle(from, { ...from, x: -0.25 }, 0, ground), null);
});

test("solid ground stops the back of the bus even when no wall edge was collected", () => {
  const ground = { ...clear, solid: (x: number) => x < -12.2 };
  assert.equal(articulatedAngle(from, { ...from, x: 0.1 }, 0, ground), null);
  assert.equal(articulatedAngle(from, { ...from, x: 0.25 }, 0, ground), 0);
});
