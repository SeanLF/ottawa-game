import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { joined } from "./merge-meshes.ts";

const triangles = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.attributes.position.count) / 3;

test("two boxes with one material become one mesh with every triangle, and their old geometry is disposed", () => {
  const scene = new THREE.Group(),
    paint = new THREE.MeshBasicMaterial(),
    first = new THREE.Mesh(new THREE.BoxGeometry(), paint),
    second = new THREE.Mesh(new THREE.BoxGeometry(), paint);
  let gone = 0;
  for (const mesh of [first, second]) {
    const dispose = mesh.geometry.dispose.bind(mesh.geometry);
    mesh.geometry.dispose = () => {
      gone += 1;
      dispose();
    };
    scene.add(mesh);
  }
  const out = joined(scene),
    meshes = out.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0].material, paint);
  assert.equal(triangles(meshes[0].geometry), 24);
  assert.equal(gone, 2);
});

test("an indexed part and a flat part with the same attributes join flat", () => {
  const scene = new THREE.Group(),
    paint = new THREE.MeshBasicMaterial(),
    flat = new THREE.BoxGeometry().toNonIndexed();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), paint), new THREE.Mesh(flat, paint));
  const out = joined(scene),
    meshes = out.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0].geometry.index, null);
  assert.equal(triangles(meshes[0].geometry), 24);
});

test("different materials or attributes stay apart", () => {
  const scene = new THREE.Group(),
    one = new THREE.MeshBasicMaterial(),
    other = new THREE.MeshBasicMaterial(),
    bare = new THREE.BoxGeometry();
  bare.deleteAttribute("uv");
  scene.add(
    new THREE.Mesh(new THREE.BoxGeometry(), one),
    new THREE.Mesh(new THREE.BoxGeometry(), other),
    new THREE.Mesh(bare, one),
  );
  const out = joined(scene);
  assert.equal(out.children.length, 3);
});

test("a child with its own visible rule or an InstancedMesh stays untouched", () => {
  const scene = new THREE.Group(),
    paint = new THREE.MeshBasicMaterial(),
    rule = new THREE.Mesh(new THREE.BoxGeometry(), paint),
    instanced = new THREE.InstancedMesh(new THREE.BoxGeometry(), paint, 1),
    hidden = new THREE.Mesh(new THREE.BoxGeometry(), paint);
  let asked = true;
  Object.defineProperty(rule, "visible", { get: () => asked, set: (on: boolean) => (asked = on) });
  hidden.visible = false;
  scene.add(
    new THREE.Mesh(new THREE.BoxGeometry(), paint),
    new THREE.Mesh(new THREE.BoxGeometry(), paint),
    rule,
    instanced,
    hidden,
  );
  const out = joined(scene);
  assert.equal(out.children.length, 4);
  assert.ok(out.children.includes(rule));
  assert.ok(out.children.includes(instanced));
  assert.ok(out.children.includes(hidden));
  assert.equal(out.children.filter((o) => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)).length, 3);
});
