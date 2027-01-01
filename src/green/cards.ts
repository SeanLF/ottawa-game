import * as THREE from "three";
import { once } from "../people/once.ts";

const loader = new THREE.TextureLoader(),
  look = { anisotropy: 4, colorSpace: THREE.SRGBColorSpace };
const plain = async (name: string): Promise<THREE.Texture> =>
  Object.assign(await loader.loadAsync(`/trees/${name}.webp`), { ...look, flipY: false });
export const foliage = (name: string): Promise<THREE.Texture> => once(`card ${name}`, () => plain(name));
