import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { DEPTH } from "./depth.ts";

const SIZE = 64,
  GAP = 0.03;
const lost = async (away: number, options: object): Promise<number> => {
  const renderer = new THREE.WebGPURenderer({ antialias: false, ...options }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(2, 1, 0.12, 52_429),
    target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType }),
    plane = new THREE.PlaneGeometry(400, 400),
    glass = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: 0x00ff00 })),
    wall = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: 0xff0000 }));
  let worst = 0;
  await renderer.init();
  glass.position.z = -away;
  wall.position.z = -away - GAP;
  glass.rotation.y = wall.rotation.y = 0.5;
  wall.renderOrder = 1;
  scene.add(glass, wall);
  for (let k = 0; k < 4; k += 1) {
    camera.position.set(k * 0.37, k * 0.21, k * 0.013);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const seen = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE);
    let red = 0;
    for (let q = 0; q < seen.length; q += 4) red += Number(seen[q] > 0.5);
    worst = Math.max(worst, red / (SIZE * SIZE));
  }
  target.dispose();
  plane.dispose();
  await renderer.dispose();
  return worst;
};
test("glass 3 cm before a wall stays before it at 500 m", async () => {
  expect(await lost(500, DEPTH)).toBe(0);
});
test("with ordinary depth the wall comes through, so this test can see the fault", async () => {
  expect(await lost(500, {})).toBeGreaterThan(0.01);
});
