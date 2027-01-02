import {
  abs,
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cos,
  dot,
  float,
  fract,
  max,
  mix,
  positionGeometry,
  sin,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import * as THREE from "three/webgpu";
import { type SolidSegment, segmentSolid } from "../../../base/core/solid-volume.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { BOTH, beam, heap, type Spot } from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { ASHLAR } from "../../nature/water/surface-codes.ts";
import { surface } from "../../nature/water/surface-material.ts";
import { type Loop, outward, type Point, pointOn } from "./loop-paths.ts";
import { mesh, type Pool } from "./pool-layouts.ts";

const DROPS = 46;
const spray = (jets: Point[], level: number) => {
  const drop = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    spots = new Float32Array(jets.length * DROPS * 4);
  jets.forEach(([x, y], j) => {
    for (let k = 0; k < DROPS; k += 1) spots.set([x, level, -y, (k + 0.37 * j) / DROPS], (j * DROPS + k) * 4);
  });
  drop.index = sheet.index;
  drop.setAttribute("position", sheet.attributes.position);
  drop.setAttribute("spot", new THREE.InstancedBufferAttribute(spots, 4));
  drop.instanceCount = jets.length * DROPS;
  const spot = attribute<"vec4">("spot", "vec4"),
    pos = positionGeometry,
    seed = fract(sin(spot.w.mul(91.7).add(spot.x)).mul(4375.5)),
    t = fract(now.time.mul(0.95).add(spot.w).add(seed.mul(0.3))),
    a = seed.mul(6.283),
    out1 = float(0.05).add(fract(seed.mul(7.3)).mul(0.2)),
    at = spot.xyz.add(
      vec3(cos(a).mul(out1).mul(t), float(4.0).mul(0.95).mul(t).mul(float(1).sub(t)), sin(a).mul(out1).mul(t)),
    ),
    v = cameraViewMatrix.mul(vec4(at, 1)),
    shift = vec2(float(0.05).add(t.mul(0.04)), float(0.05).add(abs(float(1).sub(t.mul(2))).mul(0.13))),
    clip = cameraProjectionMatrix.mul(vec4(v.xy.add(pos.xy.mul(shift)), v.zw)),
    p = varying(pos.xy.mul(2)),
    thin = varying(float(0.75).sub(t.mul(0.4))),
    r = max(float(0), float(1).sub(dot(p, p))),
    material = new THREE.NodeMaterial();
  Object.assign(material, {
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexNode: clip,
    colorNode: vec4(mix(vec3(0.84, 0.9, 0.94), vec3(0.3, 0.33, 0.4), now.night), r.mul(thin)),
  });
  const m = new THREE.Mesh(drop, material);
  m.frustumCulled = false;
  m.renderOrder = 12;
  return m;
};
const rimmed = (loop: Loop, [wide, high]: Pool["rim"], level: number, ground: (x: number, y: number) => number) => {
  const h = heap(),
    n = Math.round(loop.long / 0.8),
    solids: SolidSegment[] = [],
    at = (k: number): Point => {
      const s = (k * loop.long) / n,
        [x, y] = pointOn(loop, s),
        [nx, ny] = outward(loop, s);
      return [x + (nx * wide) / 2, y + (ny * wide) / 2];
    };
  for (let k = 0; k < n; k += 1) {
    const a = at(k),
      b = at((k + 1) % n),
      low = Math.min(ground(...a), ground(...b)) - 0.2;
    beam(h, [...a, low] as Spot, [...b, low] as Spot, wide, level + high - low, ASHLAR, -9, BOTH);
    solids.push(segmentSolid(a, b, wide / 2, { bottom: low, top: level + high }));
  }
  return { rim: built(h), solids };
};
export const raised = (
  { loop, rim, water, jets }: Pool,
  level: number,
  ground: (x: number, y: number) => number,
): { group: THREE.Group; wet: THREE.Group; solids: SolidSegment[] } => {
  const group = new THREE.Group(),
    wet = new THREE.Group(),
    edge = rimmed(loop, rim, level, ground),
    [rows, faces] = mesh(loop, level + water, rim[1] - water);
  wet.add(surface(rows, faces, []));
  if (jets.length) wet.add(spray(jets, level + water));
  group.name = "pool";
  group.add(edge.rim, wet);
  return { group, wet, solids: edge.solids };
};
