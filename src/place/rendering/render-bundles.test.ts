import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { comesBack, drawsNow, inOrder, isInView, lookOf, recordAgain } from "./render-bundles.ts";

const made = (): { bundle: THREE.BundleGroup; one: THREE.Mesh } => {
  const bundle = new THREE.BundleGroup(),
    one = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial());
  one.position.x = 10;
  bundle.add(one, new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), one.material));
  bundle.updateMatrixWorld(true);
  return { bundle, one };
};

test("a bundle is recorded again after a real change, and only then", () => {
  const { bundle, one } = made();
  lookOf(bundle);
  const changes: [string, () => void][] = [
    ["hidden", () => (one.visible = false)],
    ["another layer", () => one.layers.set(4)],
    ["another material", () => (one.material = new THREE.MeshStandardMaterial())],
    ["another level", () => one.geometry.setIndex([0, 1, 2])],
    ["part of the shape", () => one.geometry.setDrawRange(0, 3)],
    ["gone", () => bundle.remove(one)],
    [
      "moved",
      () => {
        bundle.position.y = 3;
        bundle.updateMatrixWorld(true);
      },
    ],
  ];
  for (const [name, change] of changes) {
    const { version } = bundle;
    lookOf(bundle);
    assert.equal(bundle.version, version, `still before: ${name}`);
    change();
    lookOf(bundle);
    assert.equal(bundle.version, version + 1, name);
  }
});

test("a smaller change, such as another shadow, is seen within a second", () => {
  const { bundle, one } = made();
  lookOf(bundle);
  const { version } = bundle;
  one.castShadow = true;
  for (let k = 0; k < 24; k += 1) lookOf(bundle);
  assert.equal(bundle.version, version + 1);
});

test("a bundle already in the picture waits with its new recording until the next frame", () => {
  const { bundle } = made(),
    eye = new THREE.PerspectiveCamera(),
    all = new THREE.Frustum(...Array.from({ length: 6 }, () => new THREE.Plane(new THREE.Vector3(1, 0, 0), 1000))),
    { version } = bundle;
  assert.equal(isInView(bundle, all, eye, 1), true);
  recordAgain(bundle, 1);
  assert.equal(isInView(bundle, all, eye, 1), true);
  assert.equal(bundle.version, version);
  isInView(bundle, all, eye, 2);
  assert.equal(bundle.version, version + 1);
  isInView(bundle, all, eye, 3);
  assert.equal(bundle.version, version + 1);
  recordAgain(bundle, 9);
  assert.equal(bundle.version, version + 2);
});

test("the ball of a bundle holds all its things", () => {
  const { bundle } = made(),
    { ball } = lookOf(bundle);
  for (const x of [-1, 11]) assert.ok(ball.containsPoint(new THREE.Vector3(x, 0, 0)));
});

test("a bundle that was out of sight is recorded again, because its textures may have been replaced meanwhile", () => {
  const { bundle } = made(),
    [eye, sun] = [new THREE.PerspectiveCamera(), new THREE.OrthographicCamera()],
    { version } = bundle;
  for (const frame of [1, 20, 40]) comesBack(bundle, eye, frame);
  comesBack(bundle, sun, 90);
  assert.equal(bundle.version, version);
  comesBack(bundle, eye, 91);
  assert.equal(bundle.version, version + 1);
});

test("bundles are drawn where they stand in the order, so glass and lights that come later lie over them", () => {
  const drawn: object[][] = [],
    bundle = {},
    pass = {
      renderBundles: [bundle],
      currentPass: { executeBundles: (all: object[]) => drawn.push(all) },
      currentSets: { pipeline: "wall" },
    };
  drawsNow(pass);
  drawsNow(pass);
  assert.deepEqual(drawn, [[bundle]]);
  assert.deepEqual(pass.currentSets, { attributes: {}, bindingGroups: [], pipeline: null, index: null });
});

test("the sky comes first, then the bundles of the city, then the rest, and the ground that lies over it last", () => {
  const item = (name: string, depthWrite: boolean) => ({
      material: Object.assign(new THREE.MeshStandardMaterial({ depthWrite }), { name }),
    }),
    bundle = (name: string, renderOrder: number) => ({
      bundleGroup: Object.assign(new THREE.BundleGroup(), { name, renderOrder }),
    }),
    drawn: string[] = [];
  inOrder(
    [item("sky", false), item("car", true)],
    (some) => drawn.push(...some.map(({ material }) => material.name)),
    (some) => drawn.push(...some.map(({ bundleGroup }) => bundleGroup.name)),
    [bundle("wall", 0), bundle("ground", 2)],
  );
  assert.deepEqual(drawn, ["sky", "wall", "car", "ground"]);
});
