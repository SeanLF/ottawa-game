import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "..", ".."),
  files = globSync("src/**/*.{ts,tsx}", { cwd: root })
    .filter((file) => !file.includes(".test."))
    .map((file) => file.replaceAll("\\", "/")),
  read = (file: string): string => readFileSync(join(root, file), "utf8");

test("only the flag module samples the flag atlas", () => {
  const sampling = files.filter((file) => read(file).includes("embassy-flags-2.webp")).sort();
  assert.deepEqual(sampling, ["src/draw/blocks/flag.ts", "src/embassies/atlas.ts"]);
});

test("only the flag module owns the flag wave and cloth artwork", () => {
  assert.equal(existsSync(join(root, "src/furniture/flag.ts")), false);
  for (const file of [
    "src/embassies/index.ts",
    "src/furniture/stage.ts",
    "src/events/flags.ts",
    "src/games/marker.ts",
    "src/events/worn.ts",
  ]) {
    const text = read(file);
    assert.ok(!/\.sin\(|Math\.sin\(/.test(text), file);
  }
  assert.ok(!read("src/gpu/shapes.ts").includes("export const flying"));
  assert.ok(!read("src/events/flags.ts").includes("leafAt"));
  assert.ok(!read("src/events/flags.ts").includes("PlaneGeometry"));
});
