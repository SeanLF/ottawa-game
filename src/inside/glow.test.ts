import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { twin } from "../draw/twin.ts";
import { glow } from "./glow.ts";

const plan = {
  outline: [
    [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
  ],
  stories: [{ level: 0, floor: 0 }],
} as unknown as Parameters<typeof glow>[0];
const written = (m: THREE.Material): number => {
  const shader = { uniforms: {}, vertexShader: "", fragmentShader: "void main() {\n#include <aomap_fragment>\n}" };
  m.onBeforeCompile(
    shader as unknown as THREE.WebGLProgramParametersWithUniforms,
    null as unknown as THREE.WebGLRenderer,
  );
  return shader.fragmentShader.split("sampler2DArray uGlow;").length - 1;
};

test("a door and its crowd of copies share the light of the halls, and the shader still compiles", () => {
  for (const order of [
    ["first", "second"],
    ["second", "first"],
  ]) {
    const { dress } = glow(plan),
      first = new THREE.MeshStandardMaterial(),
      both: Record<string, THREE.Material> = { first, second: twin(first) };
    for (const which of order) dress(both[which]);
    assert.equal(written(both.first), 1);
    assert.equal(written(both.second), 1);
  }
});
