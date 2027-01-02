import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";

test("every picture that the ground carries is asked for by a shader, because an unread one still fills the phone", async () => {
  Object.assign(globalThis, { addEventListener: () => {}, location: new URL("http://localhost/") });
  const { groundMaterial } = await import("./look.ts"),
    shaders = globSync("src/place/rendering/**/*.ts")
      .map((file) => readFileSync(file, "utf8"))
      .join("\n"),
    one = new THREE.Texture(),
    tile = { i: 0, j: 0, air: { value: one }, haveAir: { value: 0 }, grain: 0, kerb: 1 },
    { told } = groundMaterial(tile, one, one, one, {}).userData as { told: Record<string, { value: unknown }> },
    pictures = Object.keys(told).filter((name) => told[name].value instanceof THREE.Texture);
  assert.deepEqual(pictures.toSorted(), ["air", "drive", "mask", "pave"]);
  assert.deepEqual(
    pictures.filter((name) => !shaders.includes(`picture("${name}"`)),
    [],
  );
});
