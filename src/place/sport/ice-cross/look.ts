import * as THREE from "three";
import {
  attribute,
  float,
  fwidth,
  mix,
  mx_noise_float,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { type Course, track } from "./course-geometry.ts";

const ACROSS = 10,
  flood = uniform(0);
type F = Node<"float">;
type V2 = Node<"vec2">;
const nz = (p: V2): F => mx_noise_float(p).mul(0.5).add(0.5);
const fbm = (p: V2): F =>
  nz(p)
    .mul(0.5)
    .add(nz(p.mul(2.1).add(7.3)).mul(0.3))
    .add(nz(p.mul(4.3).add(1.7)).mul(0.2));
const material = new Surface("icecross", () => {
  const on = varying(attribute<"vec3">("on1", "vec3")),
    p = on.xy,
    half = on.z,
    at = vec2(attribute<"vec3">("position", "vec3").x, attribute<"vec3">("position", "vec3").z.negate()),
    px = fwidth(p.x).max(fwidth(p.y)).add(0.004),
    near = float(1).sub(smoothstep(0.02, 0.09, px)),
    cloud = fbm(at.mul(0.35)),
    rim = p.x.abs().sub(half);
  let cuts = float(0) as F;
  for (let k = 0; k < 3; k += 1) {
    const a = float((k - 1) * 0.16).add(nz(at.mul(0.11).add(k * 7)).mul(0.1)),
      ca = a.cos(),
      sa = a.sin(),
      q = vec2(ca.mul(p.x).sub(sa.mul(p.y)), sa.mul(p.x).add(ca.mul(p.y))),
      cut = smoothstep(0.78, 0.93, nz(vec2(q.x.mul(22), q.y.mul(0.42)).add(k * 19))).mul(
        smoothstep(0.35, 0.65, nz(at.mul(0.6).add(k * 5))),
      );
    cuts = cuts.max(cut);
  }
  const ice1 = mix(vec3(0.46, 0.6, 0.7), vec3(0.68, 0.78, 0.84), cloud).mul(1),
    cutCol = mix(ice1, vec3(0.88, 0.92, 0.95), cuts.mul(near).mul(0.6)),
    dust = smoothstep(0.5, 0.74, fbm(at.mul(0.8).add(13)).add(smoothstep(-1.5, -0.1, rim).mul(0.26))),
    dusted = mix(cutCol, vec3(0.8, 0.85, 0.92), dust.mul(0.8)),
    snowy = smoothstep(track.plan.finish + 14, track.plan.finish + 26, p.y.add(fbm(at.mul(0.5)).mul(3))),
    snowCol = mix(dusted, vec3(0.8, 0.85, 0.92).mul(float(0.9).add(cloud.mul(0.12))), snowy.mul(0.92)),
    line = float(1).sub(smoothstep(0.09, float(0.09).add(px), p.y.sub(track.plan.gate).abs())),
    lined = mix(snowCol, vec3(0.1, 0.24, 0.15), line.mul(0.8)),
    q = vec2(p.x.add(20).div(0.5).floor(), p.y.sub(track.plan.finish).div(0.5).floor()),
    check = q.x.add(q.y).mod(2),
    band = step(0, p.y.sub(track.plan.finish)).mul(step(p.y.sub(track.plan.finish), 1)),
    colour = mix(lined, mix(vec3(0.8), vec3(0.09, 0.1, 0.11), check), band.mul(0.85)),
    lamp = p.y.mod(16.2).sub(8.1),
    lit = lamp.mul(lamp).div(34).negate().exp(),
    glow = colour
      .mul(vec3(1, 0.86, 0.66))
      .mul(now.night)
      .mul(float(0.07).add(flood.mul(float(0.24).add(lit.mul(0.85))))),
    rough = mix(float(0.13), float(0.8), dust.mul(0.9).max(snowy).max(cuts.mul(0.5).mul(near)));
  return { look: "ice", pixel: colour, rough, glow };
});
export const ice = (c: Course, from: number): THREE.Mesh => {
  const at: number[] = [],
    up: number[] = [],
    on: number[] = [],
    index: number[] = [],
    n = new THREE.Vector3(),
    rows = Math.round((c.long - from) / 0.5);
  for (let k = 0; k <= rows; k += 1) {
    const s = from + k * 0.5,
      { half, way } = c.at(s);
    for (let q = 0; q <= ACROSS; q += 1) {
      const d = ((q / ACROSS) * 2 - 1) * (half + 0.04),
        [x, y] = c.spot(s, d),
        { along, aside } = c.slopes(s, d),
        a = Math.cos(way),
        b = Math.sin(way);
      at.push(x, c.top(s, d), -y);
      n.set(-(a * along - b * aside), 1, b * along + a * aside).normalize();
      up.push(n.x, n.y, n.z);
      on.push(d, s, half);
      if (k && q) {
        const o = at.length / 3 - 1,
          w = ACROSS + 1;
        index.push(o - w - 1, o - 1, o, o - w - 1, o, o - w);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [
    ["position", at],
    ["normal", up],
    ["on1", on],
  ] as const)
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
};
