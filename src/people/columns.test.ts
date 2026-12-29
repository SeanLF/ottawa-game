import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { share } from "./columns.ts";

const SLOTS = 16,
  MATRICES = 8,
  ROWS = 3;
const body = () => {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries({ position: 3, normal: 3, uv: 2, joints: 4, shares: 4, garb: 1, puff: 1 }))
    g.setAttribute(
      name,
      new THREE.BufferAttribute(
        Float32Array.from({ length: size * 2 }, (_, k) => k + size),
        size,
      ),
    );
  return g;
};
test("a body with its rows and both matrices fits the input slots every graphics card has", () => {
  const { attributes } = share(new THREE.BufferGeometry(), body());
  assert.ok(Object.keys(attributes).length + ROWS + MATRICES <= SLOTS);
});
test("the cloth and puff of each point ride in the free place of its bones", () => {
  const from = body(),
    { attributes } = share(new THREE.BufferGeometry(), from);
  for (const k of [0, 1]) {
    assert.equal(attributes.joints.getW(k), from.getAttribute("garb").getX(k));
    assert.equal(attributes.shares.getW(k), from.getAttribute("puff").getX(k));
    assert.equal(attributes.joints.getZ(k), from.getAttribute("joints").getZ(k));
  }
});
