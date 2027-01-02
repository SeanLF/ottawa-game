import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as old from "three";
import * as now from "three/webgpu";

const BAKES =
    /^src\/(?:place\/nature\/plants\/bake(?:-ground-cover)?|place\/nature\/plants\/goods-models\/look|life\/people\/model-viewer)\.ts$/,
  gone = Object.keys(old).filter((name) => !(name in now)),
  used = (text: string): string[] =>
    gone.filter((name) => new RegExp(`(?:new THREE\\.|extends THREE\\.|THREE\\.(?=\\w+\\.))${name}\\b`).test(text));

test("the game uses nothing of the old renderer, because builds replace three by three/webgpu, which lacks it", () => {
  assert.ok(gone.includes("WebGLRenderer"));
  assert.deepEqual(used("const r = new THREE.WebGLRenderer()"), ["WebGLRenderer"]);
  assert.deepEqual(used("THREE.UniformsUtils.merge([])"), ["UniformsUtils"]);
  const files = globSync("{src,vendor}/**/*.{ts,tsx,js}").filter(
    (f) => !BAKES.test(f) && !/\.(?:test|gpu|d)\.ts$/.test(f),
  );
  assert.ok(files.length > 500);
  assert.deepEqual(
    files.flatMap((f) => used(readFileSync(f, "utf8")).map((name) => `${f} ${name}`)),
    [],
  );
});
