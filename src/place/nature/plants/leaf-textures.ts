import * as THREE from "three";
import { cards } from "../../../base/asset-loading/cards.ts";
import { packs, readsPacked, sheetOf } from "../../../base/asset-loading/compressed-textures.ts";
import { DIRECT } from "../../../base/asset-loading/packed-folders.ts";
import { once } from "../../../base/core/load-once.ts";

const loader = new THREE.TextureLoader(),
  look = { anisotropy: 4, colorSpace: THREE.SRGBColorSpace };
const plain = async (name: string): Promise<THREE.Texture> =>
  Object.assign(await loader.loadAsync(`/trees/${name}.webp`), { ...look, flipY: false });
const small = async (url: string): Promise<THREE.Texture> =>
  (await import("../../../base/asset-loading/ktx2-loader.ts")).unpack(url, look, false);
const packedAt = (name: string): string | null => {
  if (cards.beside.includes(name) && readsPacked()) return `/trees/${name}.ktx2`;
  return cards.packed.includes(name) && packs() ? `/models/${DIRECT}/trees-${name}.ktx2` : null;
};
export const foliage = (name: string): Promise<THREE.Texture> =>
  once(`card ${name}`, () => {
    const url = packedAt(name) ?? sheetOf(`/trees/${name}.webp`);
    return url ? small(url) : plain(name);
  });
