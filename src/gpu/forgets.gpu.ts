import { expect, test } from "vitest";
import * as THREE from "three/webgpu";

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
