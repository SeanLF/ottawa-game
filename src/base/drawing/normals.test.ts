import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { hold } from "./batch.ts";
import { oneCopy } from "./free-after-upload.ts";
import { shortNormals } from "./normals.ts";

const bytes = (g: THREE.BufferGeometry): number => {
    const { normal } = g.attributes;
    return normal.array.byteLength / normal.count;
  },
  ball = () => new THREE.SphereGeometry(4, 24, 16);

test("a shape that is sent once carries its normals in four bytes a corner, not twelve", () => {
  assert.equal(bytes(oneCopy(ball())), 4);
});
test("a shape in a shared batch carries its normals in four bytes a corner, not twelve", () => {
  const { bed } = hold(new THREE.Scene(), new THREE.Mesh(ball(), new THREE.MeshBasicMaterial()));
  assert.equal(bytes(bed.geometry), 4);
});
test("a short normal points the same way to half a degree", () => {
  const was = ball().attributes.normal,
    now = shortNormals(ball()).attributes.normal,
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let k = 0; k < was.count; k += 1)
    assert.ok(a.fromBufferAttribute(was, k).angleTo(b.fromBufferAttribute(now, k)) < THREE.MathUtils.degToRad(0.5));
});
test("a normal longer than one keeps its way instead of turning round", () => {
  const g = new THREE.BufferGeometry().setAttribute("normal", new THREE.Float32BufferAttribute([0, 3, 3], 3)),
    to = new THREE.Vector3().fromBufferAttribute(shortNormals(g).attributes.normal, 0);
  assert.ok(to.angleTo(new THREE.Vector3(0, 1, 1)) < 0.01);
});
test("two shapes with the same normals still share them, so they are sent once", () => {
  const body = ball(),
    shade = new THREE.BufferGeometry().setAttribute("normal", body.attributes.normal);
  assert.equal(shortNormals(body).attributes.normal, shortNormals(shade).attributes.normal);
});
test("a ray still reads the normal of a short shape", () => {
  const mesh = new THREE.Mesh(shortNormals(ball()), new THREE.MeshBasicMaterial()),
    [hit] = new THREE.Raycaster(new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, -1)).intersectObject(mesh);
  assert.ok(hit.normal && hit.normal.z > 0.99);
});
