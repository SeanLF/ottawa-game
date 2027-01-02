import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import Info from "three/src/renderers/common/Info.js";
import { coloured } from "../../place/buildings/interiors/chair-models.ts";
import { levels } from "./astc.ts";

interface Chip {
  updateTexture: (t: THREE.Texture) => void;
}
const SIDE = 64,
  THREES = "three/src/renderers/common/Textures.js";
const chip = async () => {
  const made: { format: number; levels: number }[] = [],
    gone: THREE.Texture[] = [],
    info = new Info(),
    backend = {
      get: () => ({}),
      createTexture: (t: THREE.Texture, { levels: many }: { levels: number }) =>
        made.push({ format: t.format, levels: many }),
      updateTexture: () => {},
      generateMipmaps: () => {},
      destroyTexture: (t: THREE.Texture) => gone.push(t),
    };
  const { default: Textures } = (await import(THREES)) as { default: new (...of: unknown[]) => Chip };
  return { made, gone, info, all: new Textures({}, backend, info) };
};

test("a sheet that is already on the chip is replaced there by its packed copy, a quarter of the size", async () => {
  Object.assign(globalThis, { addEventListener: () => {} });
  const { put } = await import("./swap.ts"),
    { made, gone, info, all } = await chip(),
    canvas = { width: SIDE, height: SIDE, getContext: () => null },
    t = Object.assign(new THREE.Texture<object>(canvas), {
      colorSpace: THREE.SRGBColorSpace,
      needsUpdate: true,
    });
  all.updateTexture(t);
  const plain = info.memory.texturesSize;
  put(t, levels(new Uint8Array(SIDE * SIDE * 4).fill(90), SIDE, SIDE));
  all.updateTexture(t);
  assert.equal(gone.length, 1);
  assert.deepEqual(
    made.map(({ format }) => format),
    [THREE.RGBAFormat, THREE.RGBA_ASTC_4x4_Format],
  );
  assert.equal(made[1].levels, 7);
  assert.ok(info.memory.texturesSize < plain * 0.3, `${plain} to ${info.memory.texturesSize}`);
  assert.equal(canvas.width, 0);
  assert.equal(t.mipmaps?.length, 0);
});

test("the pictures of a seat are packed once each, all but the one that bends the light", () => {
  const [map, rough, normalMap] = [new THREE.Texture(), new THREE.Texture(), new THREE.Texture()],
    skin = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, normalMap });
  assert.deepEqual(coloured([new THREE.Mesh(undefined, skin), new THREE.Mesh(undefined, skin)]), new Set([map, rough]));
});
