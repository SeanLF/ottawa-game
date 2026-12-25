import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { oneCopy } from "./onecopy.ts";

test("a shape keeps its counts and its bounds, and gives its numbers back once they are sent", () => {
  const g = new THREE.BufferGeometry(), both = new THREE.InterleavedBuffer(new Float32Array(24), 6);
  g.setAttribute("position", new THREE.InterleavedBufferAttribute(both, 3, 0)).setAttribute("normal", new THREE.InterleavedBufferAttribute(both, 3, 3)).setAttribute("tone", new THREE.BufferAttribute(new Uint16Array(16), 4, true)).setIndex(new THREE.BufferAttribute(new Uint16Array(6), 1));
  g.computeBoundingSphere();
  oneCopy(g);
  assert.equal(both.array.length, 24);
  for (const a of [both, g.attributes.tone as THREE.BufferAttribute, g.index!]) (a as unknown as { onUploadCallback: () => void }).onUploadCallback();
  assert.deepEqual([both.array.length, (g.attributes.tone as THREE.BufferAttribute).array.length, g.index!.array.length], [0, 0, 0]);
  assert.deepEqual([g.attributes.position.count, g.attributes.normal.count, g.attributes.tone.count, g.index!.count], [4, 4, 4, 6]);
  assert.ok(g.boundingSphere);
});
