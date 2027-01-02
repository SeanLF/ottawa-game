import { attribute, normalViewGeometry, vec4 } from "three/tsl";
import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test } from "vitest";
import { packed } from "./geometry-packing.ts";
import { outward } from "./person-surface.ts";

const SIZE = 8;
let renderer: THREE.WebGPURenderer, target: THREE.RenderTarget;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false });
  await renderer.init();
  target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType });
});
afterAll(async () => {
  target.dispose();
  await renderer.dispose();
});
const leans = async (kind: number, turned: boolean): Promise<number> => {
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10),
    material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }),
    card = new THREE.PlaneGeometry(4, 4);
  camera.position.z = 2;
  card.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 3].flatMap(() => [0, 1, 0]),
      3,
    ),
  );
  card.setAttribute("garb", new THREE.Float32BufferAttribute(new Float32Array(4).fill(kind), 1));
  card.setAttribute("puff", new THREE.Float32BufferAttribute(new Float32Array(4).fill(0.5), 1));
  card.setAttribute("joints", new THREE.Float32BufferAttribute(16, 4));
  card.setAttribute("shares", new THREE.Float32BufferAttribute(16, 4));
  material.outputNode = vec4(
    outward(normalViewGeometry, attribute<"vec4">("joints", "vec4").w),
    attribute<"vec4">("shares", "vec4").w,
  );
  const mesh = new THREE.Mesh(packed(card), material);
  mesh.rotation.y = turned ? Math.PI : 0;
  scene.add(mesh);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const seen = await renderer.readRenderTargetPixelsAsync(target, SIZE / 2, SIZE / 2, 1, 1);
  renderer.setRenderTarget(null);
  mesh.geometry.dispose();
  material.dispose();
  expect(seen[3]).toBeCloseTo(0.5, 4);
  return seen[1];
};
test.each([0.25, 0.35])("hair of kind %f is lit the same from both sides of a card", async (kind) => {
  expect(await leans(kind, false)).toBeCloseTo(1, 2);
  expect(await leans(kind, true)).toBeCloseTo(1, 2);
});
test("cloth is lit on the side that is seen", async () => {
  expect(await leans(2, false)).toBeCloseTo(1, 2);
  expect(await leans(2, true)).toBeCloseTo(-1, 2);
});
