import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import WebGPUBackend from "three/src/renderers/webgpu/WebGPUBackend.js";
import { oneCopy } from "../draw/onecopy.ts";
import { tellsUploads, type Uploads } from "./uploaded.ts";

Object.assign(globalThis, { GPUBufferUsage: { VERTEX: 32, INDEX: 16, COPY_SRC: 4, COPY_DST: 8, STORAGE: 128 } });

test("a shape gives its numbers back after the WebGPU renderer has sent them", () => {
  const sent: number[] = [],
    backend = new WebGPUBackend() as unknown as Uploads & { attributeUtils: unknown },
    both = new THREE.InterleavedBuffer(new Float32Array(24), 6),
    g = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.InterleavedBufferAttribute(both, 3, 0))
      .setAttribute("tone", new THREE.BufferAttribute(new Uint16Array(16), 4, true))
      .setIndex([0, 1, 2]);
  backend.attributeUtils = {
    createAttribute: (a: object) => sent.push((backend.getBufferAttribute(a) as THREE.BufferAttribute).array.length),
  };
  oneCopy(g);
  tellsUploads(backend);
  backend.createAttribute(g.attributes.position);
  backend.createAttribute(g.attributes.tone);
  backend.createIndexAttribute(g.index!);
  assert.deepEqual(sent, [24, 16, 3]);
  assert.deepEqual(
    [both.array.length, (g.attributes.tone as THREE.BufferAttribute).array.length, g.index!.array.length],
    [0, 0, 0],
  );
});
