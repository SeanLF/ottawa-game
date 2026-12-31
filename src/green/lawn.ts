import * as THREE from "three";
import { upload } from "../core/core";
import { emptyLayers, pack, packs } from "../packed/holding.ts";
import { sheets } from "./sheets";

const GRAIN = 512;
const plain = new THREE.DataArrayTexture(new Uint8Array(8).fill(128), 1, 1, 2);
plain.needsUpdate = true;
export const lawn: { grain: THREE.IUniform<THREE.DataArrayTexture> } = { grain: { value: plain } };
const FILE = "/low/lawn.webp";
export const sow = async () => {
  const look = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 2 };
  if (packs()) {
    const small = emptyLayers(look, GRAIN, GRAIN, 2);
    await pack(small, FILE, { flip: false, tall: GRAIN });
    await upload(small);
    lawn.grain.value = small as unknown as THREE.DataArrayTexture;
    return;
  }
  lawn.grain.value = await sheets({ size: GRAIN, pages: [{ file: FILE }, { file: FILE, top: GRAIN }] }, look);
};
