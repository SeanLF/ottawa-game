import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { surfaced } from "../../rendering/surfaces.ts";
import { letters, type Sign } from "./build.ts";
import { onGpu } from "./gpu-test-setup.ts";

const SIZE = 64,
  VISITS = 3;
const sign: Sign = {
  seg: [-2, 0, 2, 0],
  out: [0, -1],
  at: [0, 0],
  low: 0,
  high: 2,
  room: 4,
  name: "BOOKS",
  kind: "books",
  size: 1,
};

test("the names over the shops can be read, and their sheet leaves the chip with them", async () => {
  const gpu = await onGpu(SIZE),
    world = {
      noise: Object.assign(new THREE.DataTexture(new Uint8Array(4).fill(128), 1, 1), { needsUpdate: true }),
      land: null,
      night: now.night,
    },
    left = [];
  gpu.camera.position.set(0, 1, 2);
  for (let visit = 0; visit < VISITS; visit += 1) {
    const mesh = letters([sign]),
      ink = mesh.material;
    if (!(ink instanceof Surface)) throw new Error("the letters have no surface");
    const { made } = surfaced(world, ink),
      bare = await gpu.drawn(new THREE.Scene());
    mesh.material = made;
    expect(await gpu.drawn(new THREE.Scene().add(mesh))).not.toEqual(bare);
    for (const one of [mesh.geometry, ink, made]) one.dispose();
    await gpu.drawn(new THREE.Scene());
    left.push(gpu.renderer.info.memory.textures);
  }
  expect(new Set(left).size).toBe(1);
  expect(gpu.faults).toEqual([]);
  await gpu.end();
}, 60_000);
