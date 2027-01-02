import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { LampLighting } from "./lamplight.ts";

test("the lamps are written out, because Safari pays 30 ms a frame for any TSL loop in a surface", () => {
  const text = readFileSync("src/place/rendering/lamplight.ts", "utf8");
  assert.deepEqual(text.match(/\bLoop\s*\(/g) ?? [], []);
});

const lamp = (): THREE.PointLight => {
  const light = new THREE.PointLight("#ffffff", 1, 10);
  return Object.assign(light, { _lightNode: THREE.PointLightNode });
};
const street = () => {
  const node = new LampLighting(8).createNode([]),
    size = { width: 640, height: 320 },
    lit: number[] = [],
    renderer = {
      backend: { isWebGLBackend: false },
      getRenderTarget: () => size,
      compute: () => lit.push(node.clusteredLights.length),
    },
    frame = { renderer, camera: new THREE.PerspectiveCamera() } as unknown as THREE.NodeFrame;
  return {
    size,
    key: () => node.getCacheKey(true),
    draws: (...lights: THREE.Light[]): number[] => {
      lit.length = 0;
      node.setLights(lights);
      node.updateSize();
      node.updateBefore(frame);
      return [...lit];
    },
  };
};
test("lamps are sorted into clusters while one is lit and once after the last goes out, then not at all", () => {
  const { draws } = street();
  assert.deepEqual(draws(), [0]);
  assert.deepEqual(draws(), []);
  assert.deepEqual(draws(lamp()), [1]);
  assert.deepEqual(draws(lamp()), [1]);
  assert.deepEqual(draws(), [0]);
  assert.deepEqual(draws(), []);
});
test("a picture that grows while no lamp is lit clears its clusters again", () => {
  const { draws, size } = street();
  assert.deepEqual(draws(), [0]);
  size.width += 64;
  assert.deepEqual(draws(), [0]);
  assert.deepEqual(draws(), []);
  size.width *= 4;
  assert.deepEqual(draws(), [0]);
  assert.deepEqual(draws(), []);
});
test("skipping the clusters leaves the key of every surface as it was, so no shader is built again", () => {
  const { draws, key } = street();
  draws(lamp());
  const lit = key();
  draws();
  assert.equal(key(), lit);
});
