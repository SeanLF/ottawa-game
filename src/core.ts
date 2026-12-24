// @ts-nocheck
import * as THREE from "three";
import { shared } from "./facade.glsl.js";

export const CELL = 128, HALF = 64, REACH = 760, FORGET = 1150;
export const floats = (s) => new Float32Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
export const ask = new URLSearchParams(location.search);
const memo = JSON.parse(sessionStorage.getItem("me") ?? "null");
export const fresh = !memo;
export const me = memo ?? { x: 10.4, y: 7.8, look: -2.61, tilt: 0.1, lift: 0, dream: 0 };
for (const k of ["x", "y", "look", "tilt", "lift", "dream"]) if (ask.has(k)) me[k] = Number(ask.get(k));
export const still = ask.has("still");
export const haze = new THREE.Color(0xd9e4ea);
export const sunWay = new THREE.Vector3(0.52, 0.62, 0.58).normalize();
export const uni = { uT: { value: 0 }, uWave: { value: new THREE.Vector4(me.x, me.y, me.dream ? 1e5 : 0, 1) }, uMe: { value: new THREE.Vector3() }, uStyles: { value: 1 }, uTimber: { value: new Float32Array(32) } };
export const patch = (material, key, vertexHead, vertexBody, fragmentHead, edits, more = {}) => {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, more);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${shared}\n${vertexHead}`).replace("#include <begin_vertex>", `vec3 transformed = position;\n${vertexBody}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${shared}\n${fragmentHead}`);
    for (const [a, b] of Object.entries(edits)) s.fragmentShader = s.fragmentShader.replace(`#include <${a}>`, `#include <${a}>\n${b}`);
  };
  return material;
};
export const rise = `
attribute vec4 how; attribute vec4 who; attribute vec2 mid;
varying vec4 vHow; varying vec4 vWho; varying float vDream;
float grown(float born) { float t = clamp((uT - born - distance(mid, uMe.xy) * 0.0025) / 1.1, 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0); }`;
export const lift = `
vDream = dreamAt(mid); vHow = how; vWho = who; float sink = vDream * step(who.y, 0.5);
float hh = max(how.w, 0.0); hh = mix(hh, low(hh), sink) * grown(who.z); if (who.y > 1.5) hh = max(how.w, 0.0) * vDream * grown(who.z); transformed.y = position.y + hh + min(how.w, 0.0);
vHow.w = hh + min(how.w, 0.0); vHow.z = mix(how.z, low(how.z), clamp(sink, 0.0, 1.0)); if (who.y > 1.5 && vDream < 0.02) transformed = vec3(0.0, -900.0, 0.0);`;
const pictures = new THREE.TextureLoader();
export const lots = (s) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
export const name = (i, j) => `${i},${j}`;
export const blank = new THREE.DataTexture(new Uint8Array([60, 60, 60, 255]), 1, 1);
blank.needsUpdate = true;
export const image = (src, colour) => new Promise((ok, no) => pictures.load(src, (t) => {
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = colour ? 8 : 1;
  if (!colour) t.generateMipmaps = false, t.minFilter = THREE.LinearFilter;
  ok(t);
}, undefined, no));
export const mesh = (at, index, extra, material, depth, shadow) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  for (const [k, [list, n]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(list, n));
  if (index) g.setIndex(index);
  if (!extra.normal) g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  if (depth) m.customDepthMaterial = depth;
  m.castShadow = shadow;
  m.receiveShadow = true;
  g.computeBoundingSphere();
  g.boundingSphere.radius += 60;
  return m;
};