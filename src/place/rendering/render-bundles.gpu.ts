import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { CityDrawing, recordAgain } from "./render-bundles.ts";

const AWAY = 14,
  BACK = 10;

test("a recorded list that grows stale while the picture is being drawn is still drawn afterwards", async () => {
  const renderer = new THREE.WebGPURenderer({ antialias: false }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10),
    target = new THREE.RenderTarget(16, 16),
    lawn = new THREE.BundleGroup(),
    first = new THREE.BundleGroup(),
    grass = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: 0xffffff })),
    early = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial());
  await renderer.init();
  renderer.drawingPipeline = new CityDrawing();
  renderer.setRenderTarget(target);
  camera.position.z = 3;
  lawn.add(grass);
  first.add(early);
  first.renderOrder = -1;
  scene.add(first, lawn);
  let marks = false;
  early.onBeforeRender = () => {
    if (marks) recordAgain(lawn, renderer.info.frame);
    marks = false;
  };
  const draw = (many: number): Promise<void> =>
    new Promise((done) => {
      let left = many;
      void renderer.setAnimationLoop(() => {
        renderer.render(scene, camera);
        left -= 1;
        if (left > 0) return;
        void renderer.setAnimationLoop(null);
        done();
      });
    });
  const seen = async (): Promise<number> => (await renderer.readRenderTargetPixelsAsync(target, 8, 8, 1, 1))[0];
  await draw(BACK);
  await expect.poll(seen).toBeGreaterThan(200);
  camera.rotation.y = Math.PI;
  await draw(AWAY);
  expect(await seen()).toBe(0);
  camera.rotation.y = 0;
  marks = true;
  first.needsUpdate = true;
  await draw(1);
  await draw(BACK);
  expect(marks).toBe(false);
  expect(await seen()).toBeGreaterThan(200);
});
