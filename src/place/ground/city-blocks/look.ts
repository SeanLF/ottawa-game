import * as THREE from "three";
import { CELL } from "../../../base/core/runtime-globals.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import type { Roads } from "../../buildings/old-town/dirt-roads.ts";
import { townly } from "../../buildings/old-town/town-limits.ts";
import type { Block } from "./block.ts";

const BARE = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat);
BARE.needsUpdate = true;
const material = (
  tile: Pick<Block, "i" | "j" | "air" | "haveAir" | "grain" | "kerb">,
  mask: THREE.Texture,
  roads: Roads,
  laid: Record<string, THREE.IUniform>,
) => {
  const told = {
      ...laid,
      air: tile.air,
      ...roads,
      kerb: { value: tile.kerb },
      mask: { value: mask },
      haveAir: tile.haveAir,
      townly: { value: townly(tile.i, tile.j) },
      grain: { value: new THREE.Vector2(Math.cos(tile.grain), Math.sin(tile.grain)) },
      corner: { value: new THREE.Vector2(tile.i * CELL, tile.j * CELL) },
    },
    m = named("ground", new THREE.MeshStandardMaterial({ roughness: 0.95 }));
  m.userData.told = told;
  return m;
};
export const groundMaterial = (
  tile: Parameters<typeof material>[0],
  mask: THREE.Texture,
  drive: THREE.Texture,
  pave: THREE.Texture | null,
  laid: Record<string, THREE.IUniform>,
) => {
  const roads: Roads = { drive: { value: drive }, pave: { value: pave ?? BARE } },
    m = material(tile, mask, roads, laid);
  m.userData.roads = roads;
  return m;
};
