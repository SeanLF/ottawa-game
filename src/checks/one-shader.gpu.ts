import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test } from "vitest";
import { holder } from "../base/core/placeholder-texture.ts";
import { uWave } from "../base/core/shared-uniforms.ts";
import { now } from "../base/drawing/shader-nodes/frame-uniforms.ts";
import type { Surface } from "../base/drawing/shader-nodes/surface-material.ts";
import { coachMesh } from "../life/public-transport/coach-material.ts";
import { DOTS } from "../life/public-transport/destination-signs.ts";
import { nearBeds } from "../place/nature/plants/ground-cover.ts";
import { ROW } from "../place/nature/plants/plant-beds.ts";
import { surfaced } from "../place/rendering/surfaces.ts";

const SIZE = 32,
  BOARD = 32 / 255,
  LATER = 1000,
  LAMP = DOTS.map((many) => (many / 2 + 0.5) / many),
  world = { noise: holder(127, 127, 127, 255), land: null, night: now.night };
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
const plane = (rows: Record<string, number[]>): THREE.BufferGeometry => {
  const shape = new THREE.PlaneGeometry(1.8, 1.8),
    all = Object.values(rows).flat(),
    each = new THREE.InterleavedBuffer(new Float32Array([...all, ...all, ...all, ...all]), all.length);
  let from = 0;
  for (const [name, row] of Object.entries(rows)) {
    shape.setAttribute(name, new THREE.InterleavedBufferAttribute(each, row.length, from));
    from += row.length;
  }
  return shape;
};
const drawn = async (scene: THREE.Scene, meshes: THREE.Mesh[]) => {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10),
    made = new Map<THREE.Material, THREE.Material>(),
    shaders = new Set<string>(),
    seen: number[][] = [];
  let builds = 0;
  camera.position.z = 3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffffff, 3));
  for (const mesh of meshes) {
    const look = mesh.material as Surface;
    if (!made.has(look)) made.set(look, surfaced(world, look).made);
    mesh.material = made.get(look) as THREE.Material;
  }
  renderer.debug.onNodeBuilderCreated = (_, item) => {
    const { object, material } = item as unknown as { object: THREE.Mesh; material: THREE.Material };
    if (!meshes.includes(object)) return;
    builds += 1;
    shaders.add(String(material.side));
  };
  renderer.setRenderTarget(target);
  for (const mesh of meshes) {
    for (const other of meshes) other.visible = other === mesh;
    renderer.render(scene, camera);
    const middle = SIZE / 2;
    seen.push(Array.from(await renderer.readRenderTargetPixelsAsync(target, middle, middle, 1, 1)).slice(0, 3));
  }
  renderer.debug.onNodeBuilderCreated = null;
  return { builds, sides: shaders.size, seen };
};

test("sections of buses and trains share one shader, each with its own signs", async () => {
  const scene = new THREE.Scene(),
    meshes = [255, 0].map((tone, k) => {
      const mesh = coachMesh(
        plane({
          _part: [0, ...LAMP, 0],
          own: [0, 0, 0, 0],
          lamp: [0, 0, 0, 1],
          riders: [0, 0],
          ahead: [0, 0, 1],
          color: [0.5, 0.5, 0.5, BOARD],
        }).deleteAttribute("uv"),
        {
          map: holder(tone, tone, tone, 255),
          cells: new THREE.Vector2(1, 1),
          span: new THREE.Vector2(3 + k, 18),
          room: new THREE.Vector2(2, -10 - k),
        },
        1,
      );
      mesh.setMatrixAt(0, new THREE.Matrix4());
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }),
    { builds, sides, seen } = await drawn(scene, meshes);
  expect(builds).toBe(sides);
  expect(seen[0][0]).toBeGreaterThan(seen[1][0] + 0.2);
});
test("kinds of small plants share one shader, each with its own picture", async () => {
  const scene = new THREE.Scene(),
    tones = [holder(40, 220, 40, 255), holder(4, 20, 4, 255)],
    beds = nearBeds(
      scene,
      tones.map((page) => ({ page, shape: plane({ color: [1, 0, 0] }) })),
    ),
    meshes = scene.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  for (const bed of beds) {
    bed.add(new Float32Array(ROW).fill(0).with(3, 1), 0, 1);
    bed.geometries[0].instanceCount = 1;
  }
  Object.assign(uWave.value, { z: LATER, w: 1 });
  now.time.value = LATER;
  const { builds, seen } = await drawn(scene, meshes);
  expect(builds).toBe(1);
  expect(seen[0][1]).toBeGreaterThan(seen[1][1] * 2);
});
