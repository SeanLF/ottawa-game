import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { mayRest, meshesIn, settle } from "./bundle-eligibility.ts";
import { moves } from "./shader-nodes/moving-objects.ts";

const stood = <T extends THREE.Object3D>(root: T): T => {
  root.traverse((o) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });
  root.updateMatrixWorld(true);
  return root;
};
const still = { plain: true, stands: true, clear: false, hooked: false, moves: false, culled: true };
const thing = (clear = false): THREE.Mesh =>
  new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ transparent: clear }));

test("a solid thing that stands rests in a bundle, and each other kind stays out", () => {
  assert.equal(mayRest(still), true);
  for (const one of [
    { plain: false },
    { stands: false },
    { clear: true },
    { hooked: true },
    { moves: true },
    { culled: false },
  ])
    assert.equal(mayRest({ ...still, ...one }), false, JSON.stringify(one));
});

test("things of one place share a bundle for each order, and stay in the place where they stood", () => {
  const home = new THREE.Group(),
    all = [thing(), thing(), Object.assign(thing(), { renderOrder: 2 })],
    glass = thing(true),
    runs = moves(thing());
  home.position.set(5, 0, 0);
  home.add(...all, glass, runs);
  stood(home);
  for (const o of [...all, glass, runs]) settle(o);
  const bundles = home.children.filter((o) => o instanceof THREE.BundleGroup);
  assert.deepEqual(
    bundles.map((b) => [b.renderOrder, b.children.length]),
    [
      [0, 2],
      [2, 1],
    ],
  );
  assert.deepEqual([glass.parent, runs.parent], [home, home]);
  assert.equal(all[0].matrixWorld.elements[12], 5);
  assert.deepEqual(new Set(meshesIn(home)), new Set([...all, glass, runs]));
});

test("a place that grows later takes its bundle along", () => {
  const home = new THREE.Group(),
    one = thing();
  home.add(one);
  stood(home);
  settle(one);
  home.scale.y = 0.5;
  home.updateMatrix();
  home.updateMatrixWorld(true);
  assert.equal(one.matrixWorld.elements[5], 0.5);
  assert.equal(one.parent?.matrixWorld.elements[5], 0.5);
});

test("a thing that nobody declared as standing stays out", () => {
  const home = new THREE.Group(),
    one = thing();
  home.add(one);
  settle(one);
  assert.equal(one.parent, home);
});
