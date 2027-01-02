import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { spotsOf } from "./seat-finder.ts";

const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z),
  all = (...parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts);
test("on a bench with a back he looks away from the back", () => {
  const spots = spotsOf(all(box(1.6, 0.05, 0.45, 0, 0.43, 0), box(1.6, 0.4, 0.05, 0, 0.7, -0.24)));
  assert.ok(spots.length >= 2 && spots.every((s) => s.dz > 0.9 && Math.abs(s.y - 0.455) < 0.02), JSON.stringify(spots));
});
test("between two arm rests everybody looks ahead, and nobody sits half on an arm rest", () => {
  const spots = spotsOf(
    all(
      box(1.8, 0.05, 0.45, 0, 0.43, 0),
      box(1.8, 0.4, 0.05, 0, 0.7, -0.24),
      box(0.05, 0.25, 0.45, 0.9, 0.55, 0),
      box(0.05, 0.25, 0.45, -0.9, 0.55, 0),
    ),
  );
  assert.ok(spots.length >= 2 && spots.every((s) => s.dz === 1 && Math.abs(s.x) < 0.8), JSON.stringify(spots));
});
test("on a stand with higher rows behind he looks away from them", () => {
  const spots = spotsOf(all(box(3, 0.05, 0.3, 0, 0.42, 0.4), box(3, 0.05, 0.3, 0, 0.78, -0.2)));
  assert.ok(spots.length >= 3 && spots.every((s) => s.dz > 0.9), JSON.stringify(spots));
});
test("at a picnic table he sits on the bench and looks at the table, never on the table", () => {
  const spots = spotsOf(
    all(box(1.8, 0.05, 0.7, 0, 0.74, 0), box(1.8, 0.05, 0.28, 0, 0.44, 0.65), box(1.8, 0.05, 0.28, 0, 0.44, -0.65)),
    true,
  );
  assert.ok(spots.length >= 4 && spots.every((s) => s.y < 0.5 && s.dz * s.z < 0), JSON.stringify(spots));
});
test("nobody sits on a bin, a post or a flat plaque", () => {
  assert.equal(spotsOf(box(0.5, 1.1, 0.5, 0, 0.55, 0)).length, 0);
  assert.equal(spotsOf(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12).translate(0, 0.25, 0)).length, 0);
  assert.equal(spotsOf(box(1, 0.1, 1, 0, 0.05, 0)).length, 0);
});
test("a low wall is a seat on both sides", () => {
  const spots = spotsOf(box(3, 0.45, 0.4, 0, 0.225, 0));
  assert.ok(spots.length >= 4, String(spots.length));
});
