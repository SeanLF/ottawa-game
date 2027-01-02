import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three/webgpu";
import { stand } from "./blank.ts";

test("a stand-in picture is read smoothly, because three.js writes the shader from it and never blends a nearest one", () => {
  for (const t of [stand(0), stand(255)]) {
    assert.equal(t.magFilter, THREE.LinearFilter);
    assert.equal(t.minFilter, THREE.LinearMipmapLinearFilter);
  }
});
