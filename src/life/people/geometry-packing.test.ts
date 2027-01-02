import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { packed, pedestrian, share } from "./geometry-packing.ts";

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
  g.getAttribute("garb").setX(0, -1);
  g.getAttribute("puff").setX(0, 0).setX(1, 1);
  g.getAttribute("shares").setXYZ(0, 0.2, 0.3, 0.5).setXYZ(1, 1, 0, 0);
  g.getAttribute("normal").setXYZ(0, -0.6, 0, 0.8);
  return g;
};
test("a body with its rows and both matrices fits the input slots every graphics card has", () => {
  const { attributes } = share(new THREE.BufferGeometry(), packed(body()));
  assert.ok(Object.keys(attributes).length + ROWS + MATRICES <= SLOTS);
});
test("the cloth and puff of each point ride in the free place of its bones", () => {
  const from = body(),
    { attributes } = share(new THREE.BufferGeometry(), packed(from));
  for (const k of [0, 1]) {
    assert.equal(attributes.joints.getW(k), from.getAttribute("garb").getX(k));
    assert.equal(attributes.shares.getW(k), from.getAttribute("puff").getX(k));
    assert.equal(attributes.joints.getZ(k), from.getAttribute("joints").getZ(k));
  }
});
test("loading a person retains only the buffers used by the draw", async () => {
  const source = body().setIndex([0, 1, 0]),
    scene = new THREE.Group();
  for (const [name, key] of Object.entries({ joints: "skinIndex", shares: "skinWeight", garb: "_garb", puff: "_puff" }))
    source.setAttribute(key, source.getAttribute(name));
  scene.add(new THREE.Mesh(source));
  const cached = await pedestrian("test pedestrian", async () => ({ scene })),
    drawn = share(new THREE.BufferGeometry(), cached),
    buffers = (g: THREE.BufferGeometry) =>
      new Set([...Object.values(g.attributes), g.getIndex()].map((a) => a?.array.buffer)),
    visible = buffers(drawn);
  for (const buffer of buffers(cached)) assert.ok(visible.has(buffer));
});
test("normalised body attributes preserve signed normals and the three pose weights", () => {
  const { normal, shares } = packed(body()).attributes;
  assert.ok(normal.array instanceof Int16Array);
  assert.ok(shares.array instanceof Uint16Array);
  assert.ok(Math.abs(normal.getX(0) + 0.6) < 1 / 32767);
  for (const k of [0, 1]) assert.ok(Math.abs(shares.getX(k) + shares.getY(k) + shares.getZ(k) - 1) <= 1 / 255);
});
