import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { able } from "../../../base/asset-loading/compressed-textures.ts";
import { lifts } from "../../../base/core/runtime-globals.ts";
import { standIn } from "../../rendering/standin.ts";
import { furnishing } from "./furnishing-loader.ts";
import { onGpu } from "./gpu-test-setup.ts";
import { broughtBy } from "./plants.ts";

test("two rooms show oak after one download and one upload", async () => {
  const gpu = await onGpu(128),
    fetch = window.fetch.bind(window),
    before = able.basis;
  let downloads = 0,
    uploads = 0,
    oak: THREE.Texture | null = null;
  lifts(standIn(gpu.renderer));
  able.basis = true;
  window.fetch = (source, options) => {
    if (String(source instanceof Request ? source.url : source).endsWith("/oak-1.ktx2")) downloads++;
    return fetch(source, options);
  };
  try {
    for (const file of ["bench", "w-long_table"]) {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
        { scene } = await furnishing(loader, `/models/shop/${file}.glb`),
        room = new THREE.Scene().add(scene, new THREE.HemisphereLight(0xffffff, 0x888888, 2)),
        box = new THREE.Box3().setFromObject(scene),
        centre = box.getCenter(new THREE.Vector3()),
        size = box.getSize(new THREE.Vector3()).length(),
        wood = scene
          .getObjectsByProperty("isMesh", true)
          .flatMap((o) => (o as THREE.Mesh).material)
          .find((m) => m.name === "wood") as THREE.MeshStandardMaterial;
      expect(wood.map).toBeTruthy();
      if (!oak) {
        oak = wood.map!;
        oak.onUpdate = () => {
          uploads++;
        };
      }
      expect(wood.map).toBe(oak);
      gpu.camera.position.copy(centre).addScaledVector(new THREE.Vector3(0.3, 0.9, 1), size);
      gpu.camera.lookAt(centre);
      const textured = await gpu.drawn(room);
      wood.map = null;
      wood.needsUpdate = true;
      const bare = await gpu.drawn(room);
      expect(textured).not.toEqual(bare);
      wood.map = oak;
      for (const item of broughtBy(scene)) item.dispose();
    }
    expect(downloads).toBe(1);
    expect(uploads).toBe(1);
    expect(gpu.faults).toEqual([]);
  } finally {
    window.fetch = fetch;
    able.basis = before;
    await gpu.end();
  }
});
