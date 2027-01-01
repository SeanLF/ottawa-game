import * as THREE from "three";
import { packs } from "../packed/holding.ts";
import { DIRECT } from "../packed/home.ts";
import { once } from "../core/once.ts";
import { cards } from "../packed/cards.ts";

const loader = new THREE.TextureLoader(),
  look = { anisotropy: 4, colorSpace: THREE.SRGBColorSpace };
const plain = async (name: string): Promise<THREE.Texture> =>
  Object.assign(await loader.loadAsync(`/trees/${name}.webp`), { ...look, flipY: false });
const small = async (name: string): Promise<THREE.Texture> =>
  (await import("../packed/packed.ts")).unpack(`/models/${DIRECT}/trees-${name}.ktx2`, look, false);
export const foliage = (name: string): Promise<THREE.Texture> =>
  once(`card ${name}`, () => (packs() && cards.packed.includes(name) ? small(name) : plain(name)));
