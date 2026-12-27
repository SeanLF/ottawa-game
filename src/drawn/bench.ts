import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../core/core";
import type { Bench } from "./fixtures.ts";

const MOST = 16,
  LONG = 1.8;
const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  lean: number,
  slat: number,
): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d).rotateX(lean).translate(x, y, z);
  return g.setAttribute("slat", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(slat), 1));
};
/** Snow nobody has swept off: a cushion with round edges, as thick as told. Slat -2; it grows with the winter. */
const heap = (w: number, d: number, y: number, z: number, thick: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, 1, d, 26, 1, 6),
    at = g.attributes.position,
    round = (t: number) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 5)));
  for (let k = 0; k < at.count; k += 1) {
    const x = at.getX(k),
      q = at.getZ(k),
      top = at.getY(k) > 0;
    at.setXYZ(
      k,
      x,
      top
        ? thick *
            (0.12 + 0.88 * round((2 * x) / w) * round((2 * q) / d)) *
            (1 + 0.12 * Math.sin(x * 9) + 0.08 * Math.sin(x * 23 + q * 11))
        : -0.004,
      q,
    );
  }
  g.computeVertexNormals();
  return g.translate(0, y, z).setAttribute("slat", new THREE.BufferAttribute(new Float32Array(at.count).fill(-2), 1));
};
/** A park bench whose slats the neighbours painted, each slat by someone else: one draw call for all of them. */
export const benches = (scene: THREE.Scene) => {
  const seat = [0, 1, 2, 3].map((k) => box(LONG, 0.032, 0.092, 0, 0.45 - 0.006 * k, 0.2 - 0.106 * k, 0, k)),
    back = [0, 1, 2].map((k) => box(LONG, 0.1, 0.028, 0, 0.6 + 0.125 * k, -0.225 - 0.028 * k, -0.22, 4 + k));
  const legs = [-1, 1].flatMap((m) => [
      box(0.06, 0.43, 0.06, m * 0.7, 0.215, 0.17, 0, -1),
      box(0.06, 0.92, 0.055, m * 0.7, 0.45, -0.2, -0.14, -1),
      box(0.06, 0.06, 0.44, m * 0.7, 0.4, -0.01, 0, -1),
    ]),
    shape = mergeGeometries([
      ...seat,
      ...back,
      ...legs,
      heap(LONG - 0.03, 0.41, 0.468, 0.04, 0.105),
      heap(LONG - 0.02, 0.05, 0.9, -0.28, 0.05),
    ]),
    luck = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  shape.setAttribute("luck", luck);
  const stuff = patch(
    new THREE.MeshStandardMaterial({ roughness: 0.62 }),
    "paintedbench",
    "attribute float slat; attribute float luck; varying vec4 vSlat; varying vec2 vSpot; varying vec2 vFlat;",
    "float white = smoothstep(0.1, 0.7, uSeason.x); if (slat < -1.5) { float under = position.z < -0.2 ? 0.9 : 0.468; transformed.y = under + (position.y - under) * white; if (white < 0.02) transformed *= 0.0; } transformed.y -= 0.09 * white; vSlat = vec4(position, slat); vSpot = vec2(instanceMatrix[3].x, -instanceMatrix[3].z); vFlat = vec2(position.x, slat < 3.5 ? position.z - (0.2 - 0.106 * slat) : position.y - (0.6 + 0.125 * (slat - 4.0))) + vec2(luck * 7.0, 0.0);",
    `varying vec4 vSlat; varying vec2 vSpot; varying vec2 vFlat;
vec3 pot(float k) { k = mod(floor(k), 7.0); return k < 0.5 ? vec3(0.76, 0.08, 0.05) : k < 1.5 ? vec3(0.90, 0.47, 0.02) : k < 2.5 ? vec3(0.03, 0.34, 0.33) : k < 3.5 ? vec3(0.07, 0.17, 0.50) : k < 4.5 ? vec3(0.72, 0.15, 0.32) : k < 5.5 ? vec3(0.10, 0.36, 0.11) : vec3(0.84, 0.76, 0.58); }`,
    {
      color_fragment: `if (dreamAt(vSpot) < 0.6) discard; if (vSlat.w < -1.5) { diffuseColor.rgb = vec3(0.80, 0.85, 0.92) * (0.93 + 0.09 * noise2(vSlat.xz * 9.0)); ploughed = 1.0; } else if (vSlat.w < -0.5) diffuseColor.rgb = vec3(0.23, 0.13, 0.07); else {
  float one = floor(vSlat.w + 0.5), seed = one * 3.7 + dot(floor(vSpot), vec2(0.31, 0.17)), hand = hash1(seed), first = one + floor(hash1(floor(vSpot.x) + 3.0) * 7.0); vec3 under = pot(first), over = pot(first + 2.0 + floor(hand * 3.0)); float mark;
  if (hand < 0.3) { vec2 q = vec2(mod(vFlat.x, 0.14) - 0.07, vFlat.y); mark = 1.0 - smoothstep(0.021, 0.024, length(q)); }
  else if (hand < 0.55) mark = 1.0 - smoothstep(0.009, 0.012, abs(vFlat.y - 0.022 * sin(vFlat.x * 34.0)));
  else if (hand < 0.8) { vec2 q = vec2(mod(vFlat.x, 0.2) - 0.1, vFlat.y); float r = length(q), a = atan(q.y, q.x); mark = 1.0 - smoothstep(0.0, 0.003, r - 0.022 - 0.014 * cos(a * 5.0)); over = mix(vec3(0.90, 0.55, 0.05), over, smoothstep(0.010, 0.013, r)); }
  else mark = step(0.5, fract(vFlat.x / 0.12 + vFlat.y * 4.0));
  float worn = smoothstep(0.70, 0.86, noise2(vSlat.xz * vec2(6.0, 40.0) + seed)); diffuseColor.rgb = mix(mix(under, over, mark), vec3(0.34, 0.22, 0.13), worn * 0.7); }`,
    },
  );
  const all = new THREE.InstancedMesh(shape, stuff, MOST),
    place = new THREE.Matrix4();
  Object.assign(all, {
    name: "painted benches",
    frustumCulled: false,
    castShadow: true,
    receiveShadow: true,
    count: 0,
    visible: false,
  });
  scene.add(all);
  return (list: readonly (Bench & { z: number })[], on: boolean): void => {
    all.count = Math.min(MOST, list.length);
    all.visible = on && all.count > 0;
    for (let k = 0; k < all.count; k += 1) {
      const { x, y, z, face, luck: own } = list[k];
      all.setMatrixAt(k, place.makeRotationY(face + Math.PI / 2).setPosition(x, z, -y));
      luck.setX(k, own);
    }
    all.instanceMatrix.needsUpdate = luck.needsUpdate = true;
  };
};
