import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { float, mix, varying, vec3 } from "three/tsl";
import type { Look } from "./looks.ts";
import { masks } from "./masks.ts";
import { now } from "./now.ts";

export interface Ink {
  tint?: Node<"vec3">;
  shows?: Node<"float">;
}
export const paint = (m: THREE.NodeMaterial, row: Look, { tint = vec3(1), shows = float(1) }: Ink): void => {
  m.colorNode = mix(vec3(...row.day), vec3(...row.night), now.night).mul(varying(tint));
  m.opacityNode = masks[row.mask]().mul(varying(shows)).mul(row.opacity);
  Object.assign(m, {
    transparent: true,
    depthWrite: false,
    fog: false,
    alphaTest: row.blend === "add" ? 0 : 1 / 255,
    blending: row.blend === "add" ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
};
