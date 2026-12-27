import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { type Opening, portal } from "./portal.ts";

const eye = new THREE.PerspectiveCamera(68, 1440 / 810, 0.12, 2600),
  view = portal({ getDrawingBufferSize: (to) => to.set(1440, 810) }),
  door = (x: number, y: number): Opening => ({ at: [x, y], out: [0, -1], half: 2, low: 0, high: 3 });
eye.position.set(0, 1.7, 0);

test("visible openings project into separate regions of the picture", () => {
  const left = view.boxOf(eye, door(-4, 12)),
    right = view.boxOf(eye, door(4, 12));
  assert.ok(left && right);
  assert.ok(left.x + left.w < right.x);
});

test("openings behind the camera or far off screen are omitted", () => {
  assert.equal(view.boxOf(eye, door(0, -8)), null);
  assert.equal(view.boxOf(eye, door(70, 8)), null);
});
