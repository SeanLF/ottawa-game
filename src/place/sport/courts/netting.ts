import * as THREE from "three";
import {
  attribute,
  fwidth,
  mix,
  normalGeometry,
  positionGeometry,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { shown } from "../../../base/drawing/shader-nodes/season-visibility.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import type { Spot } from "../../nature/water/extruded-banks.ts";

export interface Netting {
  at: number[];
  on: number[];
  knit: number[];
  tell: number[];
  index: number[];
}
export const netting = (): Netting => ({ at: [], on: [], knit: [], tell: [], index: [] });
const cloth = Object.assign(
  new Surface(
    "netting",
    () => {
      const knit = varying(attribute<"vec4">("knit", "vec4")),
        at = varying(attribute<"vec2">("on1", "vec2")).div(knit.x),
        soft = fwidth(at),
        off = at.sub(0.5).fract().sub(0.5).abs(),
        thread = knit.y.div(knit.x),
        near = smoothstep(vec2(thread), soft.add(thread), off).oneMinus();
      return {
        look: "cloth",
        pixel: mix(vec3(0.02, 0.022, 0.022), vec3(0.72), knit.z),
        hole: mix(near.x.max(near.y), thread.mul(4).min(0.6), smoothstep(0.35, 1, soft.x.max(soft.y))),
        shape: () => ({
          at: positionGeometry.sub(
            vec3(0, step(shown(attribute<"vec2">("tell", "vec2").y, now.snow), 0.5).mul(900), 0),
          ),
          up: normalGeometry,
        }),
      };
    },
    THREE.DoubleSide,
  ),
  { transparent: true, depthWrite: false, alphaTest: 0.01 },
);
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
