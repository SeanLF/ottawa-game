import type * as THREE from "three";
import { AGAIN, packed } from "../../../base/asset-loading/ktx2-loader.ts";
import { TILES } from "./tree-kinds.ts";

export { TILES };
export type Tile = (typeof TILES)[number];
export const SIZE = 512;
export const tiles = () => packed<THREE.CompressedArrayTexture>("leaf-tiles", true, { ...AGAIN, anisotropy: 4 });
