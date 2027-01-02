import { float, mix, varying, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { now } from "./frame-uniforms.ts";
import { masks } from "./masks.ts";
import type { Look } from "./material-looks.ts";

export interface Ink {
  tint?: Node<"vec3">;
  mask?: Node<"float">;
  shows?: Node<"float">;
}
const blends = { over: THREE.NormalBlending, add: THREE.AdditiveBlending, multiply: THREE.MultiplyBlending };

export const paint = (
  m: THREE.NodeMaterial,
  row: Look,
  { tint = vec3(1), shows = float(1), mask = masks[row.mask]() }: Ink,
): void => {
  m.colorNode = mix(vec3(...row.day), vec3(...row.night), now.night).mul(varying(tint));
  m.opacityNode = mask.mul(varying(shows)).mul(row.opacity);
  if (row.blend === "multiply") m.premultipliedAlpha = true;
  Object.assign(m, {
    transparent: true,
    depthWrite: false,
    fog: false,
    alphaTest: row.blend === "add" ? 0 : 1 / 255,
    blending: blends[row.blend],
  });
};
