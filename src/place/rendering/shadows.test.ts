import assert from "node:assert/strict";
import { test } from "node:test";
import ClippingContext from "three/src/renderers/common/ClippingContext.js";
import * as THREE from "three/webgpu";
import { MOVING, moves, shown } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { MovingShadows, shadowSize } from "./shadows.ts";

test("a phone keeps both shadow maps at most its cap while other machines keep the detail level", () => {
  assert.equal(shadowSize(3072, true, 1024), 1024);
  assert.equal(shadowSize(1536, true, 1024), 1024);
  assert.equal(shadowSize(1024, true, 1024), 1024);
  assert.equal(shadowSize(3072, false, 1024), 3072);
});

const camera = new THREE.OrthographicCamera();
camera.layers.set(MOVING);
const picture = (pipeline: THREE.StandardDrawingPipeline, scene: THREE.Scene) => {
  const calls: [THREE.Object3D, number][] = [],
    enter = pipeline.project.bind(pipeline);
  let visited = 0;
  pipeline.renderer = { sortObjects: true, backend: {} } as THREE.WebGPURenderer;
  pipeline.project = (...args) => {
    visited += 1;
    enter(...args);
  };
  const list = {
    push: (object: THREE.Object3D, _shape: unknown, _look: unknown, order: number) => calls.push([object, order]),
  };
  try {
    pipeline.project(scene, camera, 0, list as unknown as Parameters<typeof enter>[3], new ClippingContext());
  } finally {
    pipeline.project = enter;
  }
  return { calls, visited };
};

const mesh = () => Object.assign(new THREE.Mesh(new THREE.BoxGeometry()), { frustumCulled: false });

test("the moving shadow pass visits registered branches and submits the same objects as Three", () => {
  const scene = new THREE.Scene(),
    group = Object.assign(new THREE.Group(), { renderOrder: 7 }),
    hidden = Object.assign(new THREE.Group(), { visible: false }),
    body = moves(mesh()),
    face = moves(mesh()),
    warming = moves(mesh()),
    elsewhere = moves(mesh());
  group.layers.enable(MOVING);
  body.add(face);
  warming.layers.set(30);
  hidden.add(moves(mesh()));
  group.add(body, warming);
  new THREE.Scene().add(elsewhere);
  scene.add(group, hidden, ...Array.from({ length: 1000 }, mesh));

  const before = picture(new THREE.StandardDrawingPipeline(), scene),
    after = picture(new MovingShadows(camera), scene);
  assert.deepEqual(before.calls, [
    [body, 7],
    [face, 7],
  ]);
  assert.deepEqual(after.calls, before.calls);
  assert.ok(after.visited < 10, `visited ${after.visited} objects`);

  shown(warming);
  group.remove(body);
  assert.deepEqual(picture(new MovingShadows(camera), scene).calls, [[warming, 7]]);
});

test("a moving branch inside a clipping group uses Three's full projection", () => {
  const scene = new THREE.Scene(),
    group = new THREE.ClippingGroup(),
    shadow = moves(mesh());
  group.layers.enable(MOVING);
  scene.add(group);
  group.add(shadow);
  const before = picture(new THREE.StandardDrawingPipeline(), scene),
    after = picture(new MovingShadows(camera), scene);
  assert.deepEqual(after, before);
  assert.deepEqual(after.calls, [[shadow, 0]]);
});
