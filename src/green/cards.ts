import * as THREE from "three";
import { packs, readsPacked, sheetOf } from "../packed/holding.ts";
import { DIRECT } from "../packed/home.ts";
import { once } from "../core/once.ts";
import { cards } from "../packed/cards.ts";

const loader = new THREE.TextureLoader(),
  look = { anisotropy: 4, colorSpace: THREE.SRGBColorSpace };
const plain = async (name: string): Promise<THREE.Texture> =>
  Object.assign(await loader.loadAsync(`/trees/${name}.webp`), { ...look, flipY: false });
const small = async (url: string): Promise<THREE.Texture> =>
  (await import("../packed/packed.ts")).unpack(url, look, false);
const packedAt = (name: string): string | null => {
  if (cards.beside.includes(name) && readsPacked()) return `/trees/${name}.ktx2`;
  return cards.packed.includes(name) && packs() ? `/models/${DIRECT}/trees-${name}.ktx2` : null;
};
export const foliage = (name: string): Promise<THREE.Texture> =>
  once(`card ${name}`, () => {
    const url = packedAt(name) ?? sheetOf(`/trees/${name}.webp`);
    return url ? small(url) : plain(name);
  });
