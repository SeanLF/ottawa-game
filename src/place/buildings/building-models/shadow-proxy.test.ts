import assert from "node:assert/strict";
import { test } from "node:test";
import { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import { shadeMesh } from "./shadow-proxy.ts";

await MeshoptSimplifier.ready;
const still = new THREE.Matrix4(),
  wall = () => new THREE.PlaneGeometry(10, 10, 20, 20).toNonIndexed(),
  indexed = (g: THREE.BufferGeometry) => {
    g.setIndex([...Array(g.attributes.position.count).keys()]);
    g.computeBoundingSphere();
    return g;
  };
const boundsOf = (g: THREE.BufferGeometry) => {
  const box = new THREE.Box3(),
    at = new THREE.Vector3();
  for (const k of g.index!.array) box.expandByPoint(at.fromBufferAttribute(g.attributes.position, k));
  return box;
};

test("a shadow keeps the outline of a split wall with far fewer triangles and the same vertex rows", () => {
  const shape = indexed(wall()),
    shade = shadeMesh(MeshoptSimplifier, shape, still)!;
  assert.ok(shade.index!.count < shape.index!.count / 10);
  assert.equal(shade.attributes.position, shape.attributes.position);
  assert.deepEqual(boundsOf(shade), boundsOf(shape));
});

test("a shape that cannot lose a tenth casts its own triangles", () => {
  assert.equal(shadeMesh(MeshoptSimplifier, indexed(new THREE.BoxGeometry(5, 5, 5).toNonIndexed()), still), undefined);
});

test("the allowed error is in metres after the model is placed", () => {
  const post = () => indexed(new THREE.BoxGeometry(0.05, 0.05, 0.05).toNonIndexed());
  assert.equal(shadeMesh(MeshoptSimplifier, post(), still)!.index!.count, 0);
  assert.equal(shadeMesh(MeshoptSimplifier, post(), new THREE.Matrix4().makeScale(100, 100, 100)), undefined);
});
