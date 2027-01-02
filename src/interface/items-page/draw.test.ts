import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { tall } from "../../base/core/solid-registry.ts";
import { facing, gallery, grounded, rooted, simplified, still } from "./draw.ts";
import data from "./items.json" with { type: "json" };
import { type Exhibit, layout } from "./layout.ts";
import { FRONT_EAST } from "./source.ts";

test("every exhibit is put down by its own bounding box", () => {
  for (const [offset, size] of [
    [-3, 2],
    [0, 4],
    [5, 1],
  ] as const) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size).translate(0, offset + size / 2, 0)),
      sunk = new THREE.Group();
    sunk.add(mesh);
    grounded(sunk, 40, -60, 90);
    const box = new THREE.Box3().setFromObject(sunk);
    assert.ok(Math.abs(box.min.y - 90) < 1e-6, `${offset} ${box.min.y}`);
    assert.equal(sunk.position.x, 40);
    assert.equal(sunk.position.z, -60);
  }
});

test("a maker that looks east is turned to the visitor by the source field", () => {
  const object = new THREE.Object3D();
  facing(object, FRONT_EAST);
  assert.equal(object.rotation.y, -Math.PI / 2);
  const still = new THREE.Object3D();
  facing(still);
  assert.equal(still.rotation.y, 0);
});

test("a flat exhibit lies clear of the grass, because two surfaces at one height flash", () => {
  const rug = new THREE.Group();
  rug.add(new THREE.Mesh(new THREE.BoxGeometry(5, 0.02, 5)));
  grounded(rug, 0, 0, 90);
  assert.ok(new THREE.Box3().setFromObject(rug).min.y > 90.05);
});

test("adding an exhibit queues its full LOD solid and hiding the level disables it", async () => {
  const { field } = data;
  const scene = new THREE.Scene(),
    make = async () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)),
    exhibit: Exhibit = { id: "fixture", name: "Fixture", kind: "fixture", source: "furniture", radius: 1, height: 1 },
    rows = layout([exhibit], field),
    place = rows[0].places[0],
    show = gallery({
      scene,
      rows,
      byName: new Map([["furniture", { name: "furniture", list: async () => [exhibit], make }]]),
      notes: [],
      plaques: { show: () => {}, drop: () => {} },
      update: () => {},
    }),
    height = () => {
      tall.settle(place.x - 2, place.y, field.height);
      return tall.top(place.x, place.y, field.height);
    };
  show.eye(place.x, place.y);
  show.scan();
  for (let k = 0; k < 30 && !show.loaded(); k += 1) await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(show.loaded(), 1);
  assert.equal(height(), -Infinity);
  for (let k = 0; k < 30 && height() === -Infinity; k += 1) {
    show.solidFrame();
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
  assert.equal(height(), field.height + 1);
  const lod = scene.children[0] as THREE.LOD;
  lod.levels[0].object.visible = false;
  assert.equal(height(), -Infinity);
});

test("a shrub, which keeps its place in its own data, is told where it stands however deep it hangs", () => {
  const told: number[][] = [],
    shrub = new THREE.Object3D(),
    group = new THREE.Group().add(shrub);
  shrub.userData.stand = (...at: number[]) => told.push(at);
  assert.equal(rooted(group, { x: 3, y: 4 }), true);
  assert.deepEqual(told, [[3, 4, 90]]);
  assert.equal(rooted(new THREE.Group(), { x: 3, y: 4 }), false);
});

test("an exhibit far away is drawn by its simpler model", () => {
  const box = () => new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10)),
    close = box(),
    far = box(),
    exhibit = still(close),
    camera = new THREE.PerspectiveCamera();
  simplified(exhibit, far, 100);
  const seen = (z: number) => {
    camera.position.set(0, 0, z);
    camera.updateMatrixWorld();
    exhibit.update(camera);
    return [close.visible, far.visible];
  };
  assert.deepEqual(seen(50), [true, false]);
  assert.deepEqual(seen(200), [false, true]);
});

test("a small exhibit stays in the picture however far the visitor flies", () => {
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)),
    exhibit = still(bench),
    camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 900, 900);
  camera.updateMatrixWorld();
  exhibit.update(camera);
  assert.equal(bench.visible, true);
});
