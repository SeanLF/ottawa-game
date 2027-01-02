import assert from "node:assert/strict";
import { test } from "node:test";
import type ClusteredLightsNode from "three/addons/tsl/lighting/ClusteredLightsNode.js";
import * as THREE from "three/webgpu";
import { LampLighting } from "../../rendering/lamplight.ts";
import { standIn } from "../../rendering/standin.ts";
import { sizesLamps } from "./lamp-grid.ts";

test("the first picture of a room does not change the key of the shaders that were built before it", () => {
  const lighting = new LampLighting(16),
    room = new THREE.Scene(),
    renderer = standIn({
      lighting,
      info: {},
      getDrawingBufferSize: (to: THREE.Vector2) => to.set(1920, 1080),
    } as unknown as THREE.WebGPURenderer),
    keyAfter = (sizes: boolean): boolean => {
      const scene = sizes ? room : new THREE.Scene(),
        node = lighting.getNode(scene) as ClusteredLightsNode;
      if (sizes) sizesLamps(renderer, scene);
      node.setSize(1, 1);
      const before = node.getCacheKey(true);
      node.setSize(1920, 1080);
      return node.getCacheKey(true) === before;
    };
  assert.equal(keyAfter(false), false);
  assert.equal(keyAfter(true), true);
});
