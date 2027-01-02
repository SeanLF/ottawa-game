import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { holder } from "./placeholder-texture.ts";

test("a picture that waits for another is smooth, or WebGPU never smooths the one that follows", () => {
  assert.equal(holder(1, 2, 3, 4).magFilter, THREE.LinearFilter);
});
test("no other file makes a picture of one byte dot", () => {
  const made = globSync("src/**/*.ts").filter(
    (f) =>
      !/holder|gpu.blank|test/.test(f) &&
      /new THREE\.DataTexture\(\s*new Uint8Array\([^)]*\),\s*1,\s*1\)/.test(readFileSync(f, "utf8")) &&
      !/Object\.assign\(new THREE\.DataTexture\(new Uint8Array\([^)]*\),\s*1,\s*1\)/.test(readFileSync(f, "utf8")),
  );
  assert.deepEqual(made, []);
});
