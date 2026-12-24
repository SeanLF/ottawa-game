import * as THREE from "three";
import { sheets } from "./sheets";

export const TILES = ["broad", "elm", "petals", "needle", "cedar", "creeper", "plume", "reed", "heads", "dry", "twig", "leafwall", "cedarwall", "feather"] as const;
export const TWIGS = ["linden", "elm", "bloom"] as const;
export type Tile = (typeof TILES)[number];
export const SIZE = 512;
export const tiles = () => sheets({ size: SIZE, edges: true, pages: [...TILES.map((_, k) => ({ file: "/trees/leaves.webp", top: k * SIZE })), ...TWIGS.map((k) => ({ file: `/trees/${k}-leaf.webp` }))] }, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
