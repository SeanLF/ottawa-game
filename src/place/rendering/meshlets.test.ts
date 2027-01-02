import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { CityMeshlets } from "./meshlets.ts";
import { compilePassObjects } from "./shader-precompile.ts";

test("shaders asked for ahead are those of every part, also of parts the eye does not see yet", async () => {
  const drawing = new CityMeshlets(() => null),
    scene = new THREE.Scene(),
    eye = new THREE.PerspectiveCamera(),
    behind = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial());
  let asked: boolean[] = [];
  const renderer: THREE.WebGPURenderer = Object.assign(Object.create(THREE.WebGPURenderer.prototype), {
    backend: { isWebGPUBackend: true },
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    getMRT: () => null,
    setMRT: () => {},
    getOutputBufferType: () => THREE.HalfFloatType,
    compileAsync: async (group: THREE.Group, camera: THREE.Camera) => {
      const prepared = (drawing as THREE.StandardDrawingPipeline).prepareAsync(group, camera);
      if (prepared !== undefined) await prepared;
      asked = group.children.map((o) => !o.frustumCulled);
    },
  });
  Object.assign(drawing, { renderer });
  await compilePassObjects(renderer, new THREE.PassNode(THREE.PassNode.COLOR, scene, eye), scene, eye, [behind]);
  assert.deepEqual(asked, [true]);
  assert.equal(behind.frustumCulled, true);
});
