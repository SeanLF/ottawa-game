import * as THREE from "three";
import { patch } from "../core/core";
import { HIDE } from "../water/stone";
import type { Spot } from "../water/sweep";

export interface Netting {
  at: number[];
  on: number[];
  knit: number[];
  tell: number[];
  index: number[];
}
export const netting = (): Netting => ({ at: [], on: [], knit: [], tell: [], index: [] });
const vary = "varying vec2 vOn; varying vec4 vKnit;";
const cloth = patch(
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, transparent: true, depthWrite: false }),
  "netting",
  `attribute vec2 on1; attribute vec4 knit; attribute vec2 tell; ${vary}`,
  `vOn = on1; vKnit = knit; ${HIDE}`,
  vary,
  {
    color_fragment:
      "vec2 g = vOn / vKnit.x, w = fwidth(g), d = abs(fract(g - 0.5) - 0.5); float t = vKnit.y / vKnit.x, blur = smoothstep(0.35, 1.0, max(w.x, w.y)), one = max(1.0 - smoothstep(t, t + w.x, d.x), 1.0 - smoothstep(t, t + w.y, d.y)); diffuseColor.rgb = mix(vec3(0.02, 0.022, 0.022), vec3(0.72), vKnit.z); diffuseColor.a = mix(one, min(0.6, 4.0 * t), blur); ploughed = 1.0;",
  },
);
/** One piece of net with four corners. Mesh and thread in metres, pale from 0 to 1. */
export const hang = (
  n: Netting,
  p: [Spot, Spot, Spot, Spot],
  on: [number, number][],
  [mesh, thread, pale]: number[],
  show: number,
): void => {
  const o = n.at.length / 3;
  p.forEach(([x, y, z], k) => {
    n.at.push(x, z, -y);
    n.on.push(...on[k]);
    n.knit.push(mesh, thread / 2, pale, 0);
    n.tell.push(-9, show);
  });
  n.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
export const hung = (n: Netting): THREE.Mesh | null => {
  if (!n.index.length) return null;
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [
    ["position", n.at, 3],
    ["on1", n.on, 2],
    ["knit", n.knit, 4],
    ["tell", n.tell, 2],
  ] as const)
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(n.index);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, cloth);
  m.renderOrder = 8;
  return m;
};
