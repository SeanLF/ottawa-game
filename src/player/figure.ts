import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { image, sunWay, uni } from "../core";

export type Act = readonly [first: number, count: number, fps: number, speed: number];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const skin = `
attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform vec3 uOne; uniform vec3 uTwo; uniform float uMix;
mat4 boneAt(float b, float row) { ivec2 o = ivec2(int(b + 0.5) * 3, int(row + 0.5)); return transpose(mat4(texelFetch(uBones, o, 0), texelFetch(uBones, o + ivec2(1, 0), 0), texelFetch(uBones, o + ivec2(2, 0), 0), vec4(0.0, 0.0, 0.0, 1.0))); }
mat4 poseAt(float row) { return boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; }
mat4 actAt(vec3 a) { float i = floor(a.z); return poseAt(a.x + mod(i, a.y)) * (1.0 - a.z + i) + poseAt(a.x + mod(i + 1.0, a.y)) * (a.z - i); }
mat4 posed() { return actAt(uOne) * (1.0 - uMix) + actAt(uTwo) * uMix; }`;
export const dark = () => new THREE.ShadowMaterial({ color: 0x0b1420, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const clean = "#include <color_fragment>\nploughed = 1.0;";
export const laid = "vec4 there = modelMatrix * vec4(transformed, 1.0); float up = max(0.0, there.y - uFloor); there.xz -= uSun.xz / uSun.y * up; there.y = uFloor + 0.035; transformed = (inverse(modelMatrix) * there).xyz;";
export const dress = <M extends THREE.Material>(material: M, flat: boolean, more: Record<string, THREE.IUniform>, posed: boolean): M => {
  material.customProgramCacheKey = () => `self${flat}${posed}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uSun: { value: sunWay } }, more);
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", clean);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nuniform vec3 uSun; uniform float uFloor;${posed ? skin : ""}`).replace("#include <begin_vertex>", `vec3 transformed = ${posed ? "(pose * vec4(position, 1.0)).xyz" : "position"};${flat ? laid : ""}`);
    if (posed) s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "mat4 pose = posed(); vec3 objectNormal = mat3(pose) * normal;");
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const bodies = new Map<string, Promise<[map: THREE.Texture, shape: THREE.BufferGeometry]>>();
const body = async (id: string): Promise<[THREE.Texture, THREE.BufferGeometry]> => {
  const [map, { scene }] = await Promise.all([image(`/models/folk/${id}.webp`, true, 0, false) as Promise<THREE.Texture>, loader.loadAsync(`/models/folk/${id}-near.glb`)]);
  let shape: THREE.BufferGeometry | null = null;
  scene.traverse((o) => { if (o instanceof THREE.Mesh) shape ??= o.geometry; });
  const g = shape as THREE.BufferGeometry | null;
  if (!g) throw new Error(`no body in ${id}`);
  g.setAttribute("joints", g.getAttribute("skinIndex"));
  g.setAttribute("shares", g.getAttribute("skinWeight"));
  g.deleteAttribute("skinIndex");
  g.deleteAttribute("skinWeight");
  return [map, g];
};
export const figure = async (id: string, bones: number, frames: number, floor: THREE.IUniform<number>, poses = id) => {
  const own = bodies.get(id) ?? body(id);
  bodies.set(id, own);
  const [[map, g], table] = await Promise.all([own, fetch(`/models/folk/${poses}.bones`).then((r) => { if (!r.ok) throw new Error(`${poses}.bones ${r.status}`); return r.arrayBuffer(); })]);
  const rows = new THREE.DataTexture(new Uint16Array(table), bones * 3, frames, THREE.RGBAFormat, THREE.HalfFloatType), one = { value: new THREE.Vector3(0, 1, 0) }, two = { value: new THREE.Vector3(0, 1, 0) }, mix = { value: 0 }, more = { uBones: { value: rows }, uOne: one, uTwo: two, uMix: mix, uFloor: floor };
  rows.needsUpdate = true;
  const skinned = new THREE.Mesh(g, dress(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.86, side: THREE.DoubleSide }), false, more, true)), shade = new THREE.Mesh(g, dress(dark(), true, more, true)), whole = new THREE.Group();
  skinned.receiveShadow = shade.receiveShadow = true;
  skinned.frustumCulled = shade.frustumCulled = false;
  whole.add(skinned, shade);
  return { whole, play: (a: Act, at: number, b: Act = a, bt = at, k = 0) => { one.value.set(a[0], a[1], at); two.value.set(b[0], b[1], bt); mix.value = k; } };
};
export type Figure = Awaited<ReturnType<typeof figure>>;
