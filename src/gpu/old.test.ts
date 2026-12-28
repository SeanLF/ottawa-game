import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import most from "./old.json" with { type: "json" };

const files = globSync("src/**/*.ts").filter((f) => !f.endsWith(".test.ts") && !f.startsWith("src/gpu/"));
const many = (word: RegExp): number =>
  files.reduce((sum, f) => sum + (readFileSync(f, "utf8").match(word)?.length ?? 0), 0);

test("materials that WebGPU ignores only get fewer: make a Surface instead, then lower the number in old.json", () => {
  assert.deepEqual(
    {
      hooks: many(/onBeforeCompile\s*[=:]/g),
      shaders: many(/new (THREE\.)?(Raw)?ShaderMaterial/g),
      patches: many(/[^\w.]patch\(\s*(new|coat|paint|\w+,)/g),
    },
    most,
  );
});
