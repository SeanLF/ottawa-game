import assert from "node:assert/strict";
import { test } from "node:test";
import { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import { type Cut, cuts } from "./mesh-cutting.ts";
import { shadeMesh } from "./shadow-proxy.ts";

await MeshoptSimplifier.ready;
const MOST = 500,
  still = new THREE.Matrix4(),
  shade = (g: THREE.BufferGeometry) => shadeMesh(MeshoptSimplifier, g, still),
  wall = (wide = 90) => new THREE.PlaneGeometry(40, 30, wide, 60),
  packed = () => {
    const g = wall(),
      n = g.attributes.position.count,
      rows = new THREE.InterleavedBuffer(new Float32Array(n * 6), 6);
    for (let k = 0; k < n; k += 1) {
      rows.array.set(g.attributes.position.array.subarray(k * 3, k * 3 + 3), k * 6);
      rows.array.set(g.attributes.normal.array.subarray(k * 3, k * 3 + 3), k * 6 + 3);
    }
    return new THREE.BufferGeometry()
      .setAttribute("position", new THREE.InterleavedBufferAttribute(rows, 3, 0))
      .setAttribute("normal", new THREE.InterleavedBufferAttribute(rows, 3, 3))
      .setIndex(g.index);
  },
  made = (g: THREE.BufferGeometry, whole: boolean): Cut[] =>
    [...cuts(g, { most: MOST, whole }, shade)].filter((cut) => cut !== null),
  corners = (shapes: THREE.BufferGeometry[]) =>
    shapes.flatMap((g) =>
      [...g.index!.array].flatMap((k) =>
        ["position", "normal"].flatMap((name) => [0, 1, 2].map((part) => g.getAttribute(name).getComponent(k, part))),
      ),
    );

test("joined pieces draw and shade the same triangles as loose ones, in far fewer objects", () => {
  for (const shape of [wall(), wall().toNonIndexed(), packed()]) {
    const loose = made(shape, false),
      whole = made(shape, true);
    assert.equal(loose.length, 22);
    assert.equal(whole.length, 1);
    assert.deepEqual(corners(whole.map((cut) => cut.shape)), corners(loose.map((cut) => cut.shape)));
    assert.ok(loose.some((cut) => cut.shade));
    assert.deepEqual(
      corners(whole.map((cut) => cut.shade ?? cut.shape)),
      corners(loose.map((cut) => cut.shade ?? cut.shape)),
    );
  }
});

test("a joined piece keeps short indices, and its ball holds every corner", () => {
  const whole = made(wall(1500), true),
    at = new THREE.Vector3();
  assert.ok(whole.length > 1 && whole.length < 5, `${whole.length} pieces`);
  for (const { shape, shade: thin } of whole) {
    assert.ok(shape.index!.array instanceof Uint16Array);
    assert.ok(!thin || thin.index!.array instanceof Uint16Array);
    for (const k of shape.index!.array)
      assert.ok(shape.boundingSphere!.containsPoint(at.fromBufferAttribute(shape.getAttribute("position"), k)));
  }
});

test("the work can rest after every small piece, joined or not", () => {
  let busy = 0,
    most = 0;
  const count = (g: THREE.BufferGeometry) => {
    busy += 1;
    most = Math.max(most, busy);
    return shade(g);
  };
  for (const _ of cuts(wall(), { most: MOST, whole: true }, count)) busy = 0;
  assert.equal(most, 1);
});
