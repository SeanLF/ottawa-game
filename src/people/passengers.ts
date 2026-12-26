import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, uni } from "../core";
import { sheet } from "./closet";
import { skies } from "../skies";
import { world } from "../world";
import { BONE } from "./bones.glsl";
import { chillOf, CLOTH, coated, FITTED, HIDDEN, rowOf, type Wear, wearOf } from "./clothes";
import { chosen, type Place } from "./sitting";
import { PIECE } from "./tailor";

interface Baked { people: string[]; bones: number; poses: Record<Place, [first: number, many: number]>; rows: number[]; skulls: [number, number, number][]; cuts: number[]; grid: [number, number]; shapes: [first: number, count: number][] }
export interface Passengers { name: (pose: Place, seed: number) => string; begin: () => void; put: (place: THREE.Matrix4, pose: Place, seed: number, far: number) => void; end: () => void }
const MOST = 420, NEAR = 14, JACKET = 0x1d2738, PHONE = 64;
const inside = ({ bones, grid, people, skulls, cuts }: Baked, map: THREE.Texture, poses: THREE.Texture): THREE.Material => {
  const m = new THREE.MeshBasicMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide }), all = people.length;
  m.customProgramCacheKey = () => "passengers";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: uni.uT, uNight: uni.uNight, uBones: { value: poses }, uSkulls: { value: skulls.map((p) => new THREE.Vector3(...p)) }, uCuts: { value: cuts } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
attribute vec4 joints; attribute vec4 shares; attribute float tile; uniform sampler2D uBones; uniform float uT; uniform vec3 uSkulls[${all}]; uniform float uCuts[${all}]; flat varying float uCut; varying vec2 vCloth; varying vec3 vWay; vec4 wear; vec3 uSkull;
${FITTED.replace("attribute vec4 wear; uniform vec3 uSkull;", "")}
${BONE}`)
      .replace("#include <uv_vertex>", `vCloth = uv; vMapUv = (vec2(mod(tile + 0.5, ${grid[0]}.0) - 0.5, floor((tile + 0.5) / ${grid[0]}.0)) + clamp(uv, 0.004, 0.996)) / vec2(${grid.map((n) => `${n}.0`).join()});`)
      .replace("#include <color_vertex>", "")
      .replace("#include <begin_vertex>", `int who = int(tile + 0.5); vec4 mine = getBatchingColor(getIndirectIndex(gl_DrawID)); float row = floor(mine.x), phase = fract(mine.x) * 6.283, less = floor(mine.w / 128.0); uCut = uCuts[who]; uSkull = uSkulls[who];
wear = vec4(mine.yz, dot(vec3(floor(less / 256.0), floor(mod(less, 256.0) / 16.0), mod(less, 16.0)) * 17.0, vec3(65536.0, 256.0, 1.0)), mod(mine.w, 64.0));
mat4 pose = boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; vec3 transformed = (pose * vec4(fitted(position), 1.0)).xyz; float high = max(transformed.y, 0.0);
if (garb > ${PIECE.phone - 0.5} && garb < ${PIECE.screen + 0.5}) gone = mod(floor(mine.w / ${PHONE}.0), 2.0) < 0.5;
transformed.xz += high * high * vec2(0.012, 0.007) * sin(vec2(uT * 1.1, uT * 1.7) + phase); vWay = mat3(pose) * normal;`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${HIDDEN}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vCloth; varying vec3 vWay;\n${CLOTH.replace("uniform float uCut", "flat varying float uCut")}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\nif (vGarb > 0.5) diffuseColor = vec4(vGarb > ${PIECE.phone - 0.5} ? vec3(0.01) : clothAt(vCloth), 1.0);`)
      .replace("#include <color_fragment>", `vec3 way = normalize(vWay) * (gl_FrontFacing ? 1.0 : -1.0); float lit = clamp(uNight * 1.6, 0.12, 1.0);
diffuseColor.rgb *= 0.62 * (vec3(0.72, 0.80, 0.90) * (1.0 - uNight) * (0.62 + 0.18 * way.y + 0.62 * abs(way.x) + 0.34 * max(way.z, 0.0)) + vec3(0.80, 0.76, 0.66) * lit * (0.74 + 0.34 * way.y + 0.14 * way.z));
if (vGarb > ${PIECE.screen - 0.5}) diffuseColor.rgb = vec3(0.30, 0.42, 0.55) * (0.5 + 0.5 * step(0.3, fract(vCloth.y * 5.0)));`);
  };
  return m;
};
export const passengers = async (scene: THREE.Scene): Promise<Passengers> => {
  const file = (kind: string) => `/models/folk/seated.${kind}`, [baked, raw, map, { scene: root }] = await Promise.all([fetch(file("json")).then((r) => r.json() as Promise<Baked>), fetch(file("pose")).then((r) => r.arrayBuffer()), sheet("seated"), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file("glb"))]);
  const poses = new THREE.DataTexture(new Uint16Array(raw), baked.bones * 3, raw.byteLength / baked.bones / 24, THREE.RGBAFormat, THREE.HalfFloatType), whole = new THREE.BufferGeometry();
  poses.needsUpdate = true;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = o.geometry, count = g.getAttribute("position").count;
    for (const [name, from, size] of [["position", "position", 3], ["normal", "normal", 3], ["uv", "uv", 2], ["joints", "skinIndex", 4], ["shares", "skinWeight", 4], ["garb", "_garb", 1], ["puff", "_puff", 1], ["tile", "_tile", 1]] as const) { const a = g.getAttribute(from), data = new Float32Array(count * size); for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q); whole.setAttribute(name, new THREE.BufferAttribute(data, size)); }
    whole.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
  });
  const index = whole.getIndex()?.array ?? [], crowd = new THREE.BatchedMesh(MOST, whole.getAttribute("position").count, index.length, inside(baked, map, poses));
  const shapes = baked.shapes.map(([first, count]) => {
    const own = [...new Set(Array.from(index.slice(first, first + count)))], place = new Map(own.map((k, q) => [k, q])), g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(whole.attributes)) { const data = new Float32Array(own.length * a.itemSize); own.forEach((k, q) => { for (let r = 0; r < a.itemSize; r += 1) data[q * a.itemSize + r] = a.getComponent(k, r); }); g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize)); }
    return crowd.addGeometry(g.setIndex(Array.from(index.slice(first, first + count), (k) => place.get(k) ?? 0)));
  });
  Object.assign(crowd, { frustumCulled: false, perObjectFrustumCulled: false, sortObjects: false, visible: false });
  const own = new THREE.Vector4();
  for (let k = 0; k < MOST; k += 1) { crowd.addInstance(shapes[0]); crowd.setVisibleAt(k, false); crowd.setColorAt(k, own as unknown as THREE.Color); }
  scene.add(crowd);
  const rows = baked.people.map(rowOf), worn = new Map<string, Wear>();
  let used = 0, before = 0, cold = 0, asked = "";
  return {
    name: (pose, seed) => baked.people[chosen(pose, seed, baked.people.length).who],
    begin: () => {
      const { month } = world.get(), { snow } = skies(), now = `${month},${snow > 0.3}`;
      if (now !== asked) { asked = now; cold = chillOf(month, snow); worn.clear(); }
      used = 0;
    },
    put: (place, pose, seed, far) => {
      const e = place.elements, ex = e[12] - me.x, ey = -e[14] - me.y;
      if (used >= MOST || (far > 6 && ex * Math.cos(me.look) + ey * Math.sin(me.look) < 0.25 * Math.hypot(ex, ey))) return;
      const { who, pose: k, phase } = chosen(pose, seed, baked.people.length), key = `${who},${seed}`, wear = worn.get(key) ?? wearOf(rows[who], cold, who * 4096 + (seed & 4095)), drives = pose === "drive", [coat, accent, leather, pieces] = wear;
      worn.set(key, wear);
      const less = [16, 8, 0].reduce((a, by) => a * 16 + (((leather >> by) & 255) >> 4), 0);
      crowd.setMatrixAt(used, place);
      crowd.setGeometryIdAt(used, shapes[who * 4 + (coated(rows[who], cold) ? 2 : 0) + (far < NEAR ? 0 : 1)]);
      crowd.setColorAt(used, own.set(baked.rows[who] + baked.poses[pose][0] + k + phase, drives ? JACKET : coat, accent, less * 128 + (pose === "phone" ? PHONE : 0) + (drives ? pieces & ~15 : pieces)) as unknown as THREE.Color);
      used += 1;
    },
    end: () => { for (let k = 0; k < Math.max(used, before); k += 1) if (k < used !== k < before) crowd.setVisibleAt(k, k < used); before = used; crowd.visible = used > 0; if (worn.size > 4096) worn.clear(); },
  };
};
