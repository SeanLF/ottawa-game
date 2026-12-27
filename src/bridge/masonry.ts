import * as THREE from "three";
import { patch } from "../core/core";

type Spot = [x: number, y: number, z: number];
/** The kind of the underside of a bridge: poured like kind 1, and lit in the neon city. */
export const BELLY = 1.25;
export const heap = () => ({ at: [] as number[], look: [] as number[], up: [] as number[], index: [] as number[] });
export type Heap = ReturnType<typeof heap>;
export const face = (h: Heap, p: Spot[], look: [along: number, high: number][], kind: number, wet: number) => {
  const [a, b, c] = p,
    u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    l = Math.hypot(...n) || 1,
    o = h.at.length / 3;
  p.forEach(([x, y, z], k) => {
    h.at.push(x, z, -y);
    h.up.push(n[0] / l, n[2] / l, -n[1] / l);
    h.look.push(look[k][0], look[k][1], kind, wet);
  });
  for (let k = 2; k < p.length; k += 1) h.index.push(o, o + k - 1, o + k);
};
export const block = (h: Heap, from: Spot, to: Spot, thick: number, tall: number, kind: number, wet: number) => {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    l = Math.hypot(dx, dy) || 1,
    nx = ((-dy / l) * thick) / 2,
    ny = ((dx / l) * thick) / 2,
    low = (p: Spot, s: number): Spot => [p[0] + nx * s, p[1] + ny * s, p[2]],
    top = (p: Spot, s: number): Spot => [p[0] + nx * s, p[1] + ny * s, p[2] + tall];
  for (const s of [-1, 1])
    face(
      h,
      [low(from, s), low(to, s), top(to, s), top(from, s)],
      [
        [0, from[2]],
        [l, to[2]],
        [l, to[2] + tall],
        [0, from[2] + tall],
      ],
      kind,
      wet,
    );
  face(
    h,
    [top(from, -1), top(to, -1), top(to, 1), top(from, 1)],
    [
      [0, 0],
      [l, 0],
      [l, thick],
      [0, thick],
    ],
    kind,
    wet,
  );
  for (const e of [from, to])
    face(
      h,
      [low(e, -1), low(e, 1), top(e, 1), top(e, -1)],
      [
        [0, e[2]],
        [thick, e[2]],
        [thick, e[2] + tall],
        [0, e[2] + tall],
      ],
      kind,
      wet,
    );
};
const material = patch(
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }),
  "masonry",
  "attribute vec4 look; varying vec4 vLook; varying float vDream; varying vec2 vAt;",
  "vLook = look; vAt = vec2(position.x, -position.z); vDream = dreamAt(vAt);",
  "varying vec4 vLook; varying float vDream; varying vec2 vAt;",
  {
    color_fragment: `
float kind = vLook.z; vec2 s = vLook.xy / vec2(1.15, 0.46); s.x += 0.5 * mod(floor(s.y), 2.0) + 0.2 * hash2(vec2(floor(s.y), 3.0)); vec2 f = fract(s); float w = fwidth(s.x) + 0.02, w2 = fwidth(s.y) + 0.02, one = hash2(floor(s)), joint = (1.0 - box1(0.02, 0.98, f.x, w) * box1(0.05, 0.95, f.y, w2)) * (1.0 - smoothstep(0.25, 0.8, w2));
vec3 ashlar = mix(vec3(0.33, 0.31, 0.27), vec3(0.50, 0.47, 0.40), one) * (0.82 + 0.3 * fbm(vLook.xy * 1.6)); ashlar = mix(ashlar, vec3(0.15, 0.14, 0.12), joint * 0.7);
vec3 poured = vec3(0.47, 0.46, 0.43) * (0.80 + 0.28 * fbm(vLook.xy * vec2(0.5, 1.3))) * (1.0 - 0.18 * smoothstep(0.55, 0.8, noise2(vec2(vLook.x * 2.4, vLook.y * 0.25))));
float grain = noise2(vLook.xy * vec2(1.1, 13.0)) * 0.6 + noise2(vLook.xy * vec2(4.0, 40.0)) * 0.4, gap = 1.0 - box1(0.03, 0.97, fract(vLook.y / 0.24), fwidth(vLook.y / 0.24) + 0.02); vec3 oak = mix(vec3(0.13, 0.085, 0.05), vec3(0.27, 0.18, 0.105), grain); oak = mix(oak, vec3(0.03), gap * 0.6);
vec3 wallc = kind < 0.5 ? ashlar : kind < 1.5 ? mix(poured, ashlar * vec3(1.05, 0.98, 0.88), smoothstep(0.2, 0.8, vDream)) : kind < 2.5 ? oak : kind < 3.5 ? vec3(0.72, 0.71, 0.68) : mix(vec3(0.16, 0.12, 0.075), vec3(0.13, 0.17, 0.05), smoothstep(0.3, 0.6, fbm(vLook.xy * 1.3))) * (0.75 + 0.5 * noise2(vLook.xy * 11.0));
if (kind < 1.5) { float moss = smoothstep(0.45, 0.75, fbm(vLook.xy * vec2(0.7, 0.35) + 7.0) + vDream * 0.22 - 0.1); wallc = mix(wallc, vec3(0.10, 0.16, 0.05) * (0.7 + 0.7 * noise2(vLook.xy * 9.0)), moss * (0.25 + 0.6 * vDream)); }
if (vLook.w > -50.0) { float high = vLook.y - vLook.w; wallc *= mix(0.42, 1.0, smoothstep(0.05, 0.55, high + 0.15 * noise2(vec2(vLook.x * 1.5, 1.0)))); wallc = mix(wallc, vec3(0.06, 0.09, 0.05), 0.5 * (1.0 - smoothstep(0.0, 0.3, high))); }
diffuseColor.rgb = wallc;`,
    emissivemap_fragment: `float shineB = neonHere(vAt).x; if (shineB > 0.004 && abs(vLook.z - ${BELLY}) < 0.1) { vec2 atB = mat2(0.858, -0.514, 0.514, 0.858) * vAt; float barB = atB.x / 4.0, pxB = max(fwidth(barB), 1e-4), lineB = mix(clamp((0.035 - abs(fract(barB) - 0.5)) / pxB + 0.5, 0.0, 1.0), 0.07, smoothstep(0.3, 0.9, pxB));
  totalEmissiveRadiance += mix(vec3(1.0, 0.50, 0.16), vec3(0.14, 0.72, 0.68), step(0.75, hash2(vec2(floor(barB / 3.0), 5.0)))) * (0.03 + 1.5 * lineB * (0.45 + 0.55 * fract(barB / 12.0 - uT * 0.15))) * shineB; }`,
  },
);
export const raise = (h: Heap) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(h.at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(h.up, 3));
  g.setAttribute("look", new THREE.Float32BufferAttribute(h.look, 4));
  g.setIndex(h.index);
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const sheet = (
  at: ArrayLike<number>,
  index: ArrayLike<number>,
  size: number,
  name: string,
  paint: THREE.Material,
) => {
  const n = at.length / size,
    place = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    rest = new Float32Array(n);
  for (let k = 0; k < n; k += 1) {
    place.set([at[k * size], at[k * size + 2], -at[k * size + 1]], k * 3);
    up[k * 3 + 1] = 1;
    rest[k] = size > 3 ? at[k * size + 3] : 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(place, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
  g.setAttribute(name, new THREE.BufferAttribute(rest, 1));
  g.setIndex(Array.from(index));
  const m = new THREE.Mesh(g, paint);
  m.receiveShadow = true;
  return m;
};
