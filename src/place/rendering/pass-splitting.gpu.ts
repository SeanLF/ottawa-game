import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { DEPTH } from "./depth.ts";
import { deviceOf } from "./device.ts";
import { inPortions } from "./pass-splitting.ts";

const SIDE = 64;
const drawn = async (most: number | null) => {
  const renderer = new THREE.WebGPURenderer({ antialias: false, ...DEPTH }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50),
    target = new THREE.RenderTarget(SIDE, SIDE);
  await renderer.init();
  const device = deviceOf(renderer),
    begin = GPUCommandEncoder.prototype.beginRenderPass;
  let passes = 0;
  GPUCommandEncoder.prototype.beginRenderPass = function (how) {
    passes += 1;
    return begin.call(this, how);
  };
  try {
    if (most !== null) inPortions(device, most);
    camera.position.z = 8;
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(2, 3, 4);
    scene.add(sun, new THREE.AmbientLight(0xffffff, 0.3));
    for (let k = 0; k < 12; k += 1) {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1, 16, 12),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color().setHSL(k / 12, 0.8, 0.5),
          transparent: k % 4 === 3,
          opacity: k % 4 === 3 ? 0.5 : 1,
        }),
      );
      ball.position.set((k % 4) - 1.5, Math.floor(k / 4) - 1, ((k * 7) % 5) * 0.4);
      scene.add(ball);
    }
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    passes = 0;
    renderer.render(scene, camera);
    return { passes, pixels: await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIDE, SIDE) };
  } finally {
    GPUCommandEncoder.prototype.beginRenderPass = begin;
    await renderer.dispose();
  }
};
test("a scene drawn in portions is the same picture, glass and depth included", async () => {
  const once = await drawn(null),
    cut = await drawn(3000);
  expect(once.passes).toBe(1);
  expect(cut.passes).toBeGreaterThan(3);
  expect(new Set(once.pixels).size).toBeGreaterThan(50);
  expect(cut.pixels).toEqual(once.pixels);
});
