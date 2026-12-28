import * as THREE from "three";
import { sheets } from "./sheets";

const GRAIN = 512;
const plain = new THREE.DataArrayTexture(new Uint8Array(8).fill(128), 1, 1, 2);
plain.needsUpdate = true;
export const lawn: { grain: THREE.IUniform<THREE.DataArrayTexture> } = { grain: { value: plain } };
export const sow = async () => {
  lawn.grain.value = await sheets(
    { size: GRAIN, pages: [{ file: "/low/lawn.webp" }, { file: "/low/lawn.webp", top: GRAIN }] },
    { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 2 },
  );
};
