import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { unlessLeft } from "./dispose-abandoned.ts";
import type { Inner } from "./refresh-skipping.ts";
import { keepsShaders } from "./shader-cache.ts";

test("a drawn thing whose shape is released is forgotten, though its material lives on", async () => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10),
    material = new THREE.MeshBasicMaterial();
  await renderer.init();
  renderer.setRenderTarget(new THREE.RenderTarget(16, 16));
  camera.position.z = 3;
  const visit = (): void => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(), material);
    scene.add(block);
    renderer.render(scene, camera);
    scene.remove(block);
    block.geometry.dispose();
  };
  visit();
  const list = (renderer as unknown as { _objects: { _renderObjects: Set<unknown> } })._objects._renderObjects,
    before = list.size;
  for (let k = 0; k < 20; k += 1) visit();
  expect(list.size - before).toBe(0);
});
test("a shape released and drawn again is still drawn", async () => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10),
    target = new THREE.RenderTarget(16, 16),
    box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  await renderer.init();
  renderer.setRenderTarget(target);
  camera.position.z = 3;
  scene.add(box);
  for (let k = 0; k < 3; k += 1) {
    renderer.render(scene, camera);
    const seen = await renderer.readRenderTargetPixelsAsync(target, 8, 8, 1, 1);
    expect(seen[0]).toBeGreaterThan(200);
    box.geometry.dispose();
  }
});
test("a pipeline is built once and its source twice, though the last user goes each time", async () => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10),
    material = new THREE.MeshBasicMaterial();
  await renderer.init();
  renderer.setRenderTarget(new THREE.RenderTarget(16, 16));
  camera.position.z = 3;
  const { _pipelines: line, _nodes: nodes } = renderer as unknown as Inner,
    { device } = renderer.backend as unknown as { device: GPUDevice },
    build = device.createRenderPipeline.bind(device),
    states = new Set<unknown>();
  let built = 0;
  device.createRenderPipeline = (how) => {
    built += 1;
    return build(how);
  };
  line.getForRender = keepsShaders(line.getForRender.bind(line), nodes.nodeBuilderCache, { pipelines: 8, shaders: 8 });
  for (let k = 0; k < 5; k += 1) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(), material);
    scene.add(block);
    renderer.render(scene, camera);
    for (const state of nodes.nodeBuilderCache.values()) states.add(state);
    scene.remove(block);
    block.geometry.dispose();
  }
  expect([built, states.size]).toEqual([1, 2]);
});
test("a hall left while its shaders are built is forgotten with all it holds", async () => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    hall = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  await renderer.init();
  camera.position.z = 3;
  const list = (renderer as unknown as { _objects: { _renderObjects: Set<{ object: THREE.Object3D }> } })._objects
      ._renderObjects,
    meshes = Array.from(
      { length: 6 },
      (_, k): THREE.Mesh =>
        k % 2
          ? new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
          : new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 2),
    ),
    held = (): number => [...list].filter(({ object }) => meshes.includes(object as THREE.Mesh)).length;
  hall.add(...meshes);
  const work = renderer.compileAsync(hall, camera);
  for (const mesh of meshes)
    if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    else mesh.geometry.dispose();
  await unlessLeft(work, meshes, () => true);
  expect(held()).toBe(0);
});
