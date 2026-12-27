import type * as THREE from "three";
import { AGAIN, packed } from "../packed/packed";
import { TILES, TWIGS } from "./kinds";

export { TILES, TWIGS };
export type Tile = (typeof TILES)[number];
export const SIZE = 512;
export const tiles = () => packed<THREE.CompressedArrayTexture>("leaf-tiles", true, { ...AGAIN, anisotropy: 4 });
