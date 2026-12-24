import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { image, me, sunWay, uni } from "./core";
import { BONE, LAID } from "./people/bones.glsl";
import { chillOf, CLOTH, coated, CUTS, FITTED, HIDDEN, rowOf, type Wear, wearOf, WORN } from "./people/clothes";
import { MOST, packedLook } from "./people/gaze";
import type { Rows } from "./people/motion";
import { shadow } from "./people/shadow";
import { skies } from "./skies";
import { world } from "./world";

export interface Seat { table: number; raise: Record<string, number>; heads: Record<string, [x: number, y: number, z: number, tilt: number][]>; skull: { at: [number, number, number]; size: [number, number, number] } }
export interface Seats { rows: Record<string, Rows>; stop: number; people: Record<string, Seat> }
export interface Perched { head: [x: number, y: number, z: number, tilt: number]; skull: Seat["skull"] }
interface Moves { tables: Kind["acts"][]; people: Record<string, number>; palms: Record<string, [left: Palm, right: Palm]>; necks: Record<string, [number, number, number]>; perched: Record<string, Perched> }
type Palm = [bone: number, x: number, y: number, z: number];
type Coats = Record<string, { skull: [number, number, number] }>;
interface Look { near: THREE.InstancedMesh; far: THREE.InstancedMesh; shade: THREE.InstancedMesh; coat: boolean | null }
export interface Kind { id: string; bones: number; frames: number; acts: Record<string, [first: number, count: number, fps: number, speed: number]>; tall: number }
const NEAR = 26, ROOM = 40;
const skin = `
attribute vec4 act; attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform float uT; uniform vec3 uNeck; attribute vec4 wear; float look;
${BONE}
float twist(float b) { return b < 5.5 ? 0.0 : b < 6.5 ? 0.3 : b < 7.5 ? 0.6 : b < 8.5 || b > 22.5 ? 1.0 : 0.0; }
mat4 turned(float b, float row, vec3 at) { mat4 m = boneAt(b, row); float a = look * twist(b); if (a == 0.0) return m; float c = cos(a), s = sin(a); return mat4(c, 0.0, -s, 0.0, 0.0, 1.0, 0.0, 0.0, s, 0.0, c, 0.0, at.x - c * at.x - s * at.z, 0.0, at.z + s * at.x - c * at.z, 1.0) * m; }
mat4 poseAt(float row) { vec3 at = look == 0.0 ? vec3(0.0) : (boneAt(8.0, row) * vec4(uNeck, 1.0)).xyz; return turned(joints.x, row, at) * shares.x + turned(joints.y, row, at) * shares.y + turned(joints.z, row, at) * shares.z; }
mat4 posed() { look = (fract(wear.w) - 0.5) * ${(MOST / 0.45).toFixed(4)}; if (abs(look) < 0.01) look = 0.0; float f = uT * act.z + act.w, i = floor(f); return poseAt(act.x + mod(i, act.y)) * (1.0 - f + i) + poseAt(act.x + mod(i + 1.0, act.y)) * (f - i); }`;
const dress = <M extends THREE.Material>(material: M, bones: THREE.Texture, flat: boolean, skull: THREE.Vector3, neck: THREE.Vector3, cut: number): M => {
  material.customProgramCacheKey = () => `folk${flat}`;
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nploughed = 1.0;");
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uT: uni.uT, uBones: { value: bones }, uSun: { value: sunWay }, uSkull: { value: skull }, uNeck: { value: neck }, uCut: { value: cut } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${skin}\n${FITTED.replace("attribute vec4 wear; ", "")}\nuniform vec3 uSun;`).replace("#include <beginnormal_vertex>", "mat4 pose = posed(); vec3 objectNormal = mat3(pose) * normal;")
      .replace("#include <begin_vertex>", `vec3 transformed = (pose * vec4(fitted(position), 1.0)).xyz;${flat ? `float floorAt = instanceMatrix[3].y; ${LAID}` : ""}`);
    s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${HIDDEN}`);
    if (!flat) s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${CLOTH}`).replace("#include <map_fragment>", "#include <map_fragment>\nif (vGarb > 0.5) diffuseColor = vec4(clothAt(vMapUv), 1.0);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (vGarb > 0.5) { float quilt = quiltAt(vMapUv); if (quilt >= 0.0) normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * (fract(vMapUv.y * 2.0 / 0.068) - 0.5) * 0.9); }");
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const plain = ({ scene: root }: { scene: THREE.Group }): THREE.BufferGeometry => {
  const out = new THREE.BufferGeometry();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = o.geometry, count = g.getAttribute("position").count;
    for (const [name, from, size] of [["position", "position", 3], ["normal", "normal", 3], ["uv", "uv", 2], ["joints", "skinIndex", 4], ["shares", "skinWeight", 4], ["garb", "_garb", 1], ["puff", "_puff", 1]] as const) {
      const a = g.getAttribute(from), data = new Float32Array(count * size);
      if (a) for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
      out.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld);
  });
  return out;
};
const bodies = (scene: THREE.Scene, grown: Kind[], young: Kind[], seats: Seats, coats: Coats, moves: Moves) => {
  const riding = Math.max(...Object.values(seats.rows).flatMap((r) => Object.values(r).map(([first, count]) => first + count))), list = [...grown, ...young].map((k) => ({ ...k, acts: { ...k.acts, ...Object.fromEntries(Object.entries(moves.tables[moves.people[k.id]]).map(([name, [first, ...rest]]) => [name, [k.frames + riding + first, ...rest] as Kind["acts"][string]])) } }));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), looks = list.map(() => null as Look | null), rows = list.map((k) => rowOf(k.id)), shapes = new Map<string, Promise<THREE.BufferGeometry>>(), worn = new Map<number, Wear>();
  const shape = (id: string, coat: boolean, level: string) => { const file = `/models/folk/${id}${coat ? "-coat" : ""}-${level}.glb`, made = shapes.get(file) ?? loader.loadAsync(file).then(plain); shapes.set(file, made); return made; };
  const still = new Map<string, Uint16Array>(), tables = new Map<string, Promise<THREE.DataTexture>>(), raw = (url: string) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.arrayBuffer(); }), sort = (id: string) => id.replace(/_\d+$/, "");
  const motions = (kind: Kind): Promise<THREE.DataTexture> => {
    const made = tables.get(sort(kind.id)) ?? Promise.all([raw(`/models/folk/${list.find((k) => sort(k.id) === sort(kind.id))?.id}.bones`), seats.people[kind.id] ? raw(`/models/folk/seat-${seats.people[kind.id].table}.pose`) : new ArrayBuffer(riding * kind.bones * 24), raw(`/models/folk/moves-${moves.people[kind.id]}.pose`)]).then((parts) => {
      const wide = kind.bones * 12, poses = new Uint16Array(parts.reduce((a, p) => a + p.byteLength, 0) / 2);
      parts.forEach((p, q) => { poses.set(new Uint16Array(p), [0, kind.frames, kind.frames + riding][q] * wide); });
      const table = new THREE.DataTexture(poses, kind.bones * 3, poses.length / wide, THREE.RGBAFormat, THREE.HalfFloatType);
      table.needsUpdate = true;
      still.set(sort(kind.id), poses);
      return table;
    });
    tables.set(sort(kind.id), made);
    return made;
  };
  let cold = 0, asked = "";
  const change = async (k: number): Promise<void> => {
    const look = looks[k], coat = coated(rows[k], cold);
    if (!look || look.coat === coat) return;
    const [close, away] = await Promise.all(["near", "far"].map((level) => shape(list[k].id, coat, level)));
    if (coat !== coated(rows[k], cold)) return;
    look.coat = coat;
    for (const [m, g] of [[look.near, close], [look.far, away], [look.shade, away]] as const) { for (const name of ["position", "normal", "uv", "joints", "shares", "garb", "puff"]) m.geometry.setAttribute(name, g.getAttribute(name)); m.geometry.setIndex(g.getIndex()); }
  };
  const weather = () => {
    const { month } = world.get(), { snow } = skies(), now = `${month},${snow > 0.3}`;
    if (now === asked) return;
    asked = now;
    cold = chillOf(month, snow);
    worn.clear();
    list.forEach((kind, k) => { change(k).catch((e) => { console.warn("no clothes", kind.id, String(e)); }); });
  };
  const dressed = async (kind: Kind, k: number) => {
    const coat = coated(rows[k], cold), [map, table, close, away] = await Promise.all([image(`/models/folk/${kind.id}.webp`, true, 0, false) as Promise<THREE.Texture>, motions(kind), shape(kind.id, coat, "near"), shape(kind.id, coat, "far")]);
    const skull = new THREE.Vector3(...(coats[kind.id]?.skull ?? [0, 1.65, 0])), neck = new THREE.Vector3(...moves.necks[kind.id]), cut = CUTS.indexOf(rows[k].cut as (typeof CUTS)[number]);
    const body = dress(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.86, side: THREE.DoubleSide }), table, false, skull, neck, cut), dark = dress(shadow(), table, true, skull, neck, cut);
    const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const own = g.clone(), mesh = new THREE.InstancedMesh(own, m, ROOM);
      for (const name of ["act", "wear"]) own.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    looks[k] = { near: many(close, body), far: many(away, body), shade: many(away, dark), coat };
    await change(k);
  };
  weather();
  list.forEach((kind, k) => { setTimeout(() => { dressed(kind, k).catch((e) => { console.warn("no person", kind.id, String(e)); }); }, k * 60); });
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let drawn = -1;
  const begin = () => {
    if (drawn === uni.uT.value) return;
    drawn = uni.uT.value;
    weather();
    for (const l of looks) if (l) for (const m of [l.near, l.far, l.shade]) { m.count = 0; m.visible = false; }
  };
  const wear = (kind: number, seed: number): Wear => { const key = kind * 4096 + (seed & 4095), known = worn.get(key) ?? wearOf(rows[kind], cold, key); worn.set(key, known); return known; };
  const set = (kind: number, x: number, y: number, at4: THREE.Matrix4, act: ArrayLike<number>, seed = 0, helmet = false, gazing = 0) => {
    const look = looks[kind], ex = x - me.x, ey = y - me.y, far = Math.hypot(ex, ey);
    if (!look || (far > 6 && (ex * Math.cos(me.look) + ey * Math.sin(me.look)) / far < 0.25)) return;
    const [coat, accent, leather, pieces] = wear(kind, seed), on = helmet ? pieces & ~WORN.hat : pieces;
    for (const m of [far + me.lift < NEAR ? look.near : look.far, far < 70 ? look.shade : null]) if (m && m.count < ROOM) { const { act: now, wear: own } = m.geometry.attributes; m.setMatrixAt(m.count, at4); now.setXYZW(m.count, act[0], act[1], act[2], act[3]); own.setXYZW(m.count, coat, accent, leather, packedLook(on, gazing)); m.count += 1; m.visible = true; m.instanceMatrix.needsUpdate = true; now.needsUpdate = true; own.needsUpdate = true; }
  };
  const palm = (kind: number, right: boolean, act: ArrayLike<number>, to: THREE.Vector3): THREE.Vector3 | null => {
    const { id, bones } = list[kind], poses = still.get(sort(id)), [bone, x, y, z] = moves.palms[id][right ? 1 : 0], f = uni.uT.value * act[2] + act[3], i = Math.floor(f), part = f - i;
    if (!poses) return null;
    to.set(0, 0, 0);
    for (const [k, share] of [[i, 1 - part], [i + 1, part]]) { const o = ((act[0] + ((k % act[1]) + act[1]) % act[1]) * bones + bone) * 12, m = (q: number) => THREE.DataUtils.fromHalfFloat(poses[o + q]); to.x += share * (m(0) * x + m(1) * y + m(2) * z + m(3)); to.y += share * (m(4) * x + m(5) * y + m(6) * z + m(7)); to.z += share * (m(8) * x + m(9) * y + m(10) * z + m(11)); }
    return to;
  };
  return { list, grown: grown.length, seats, perched: moves.perched, begin, set, palm, put: (kind: number, x: number, y: number, z: number, face: number, tall: number, act: ArrayLike<number>, seed = 0, look = 0) => { set(kind, x, y, place.compose(at.set(x, z, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(tall)), act, seed, false, look); } };
};
export type Company = ReturnType<typeof bodies>;
const known = new WeakMap<THREE.Scene, Promise<Company>>(), json = <T,>(url: string): Promise<T> => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json() as Promise<T>; });
export const company = (scene: THREE.Scene): Promise<Company> => {
  const made = known.get(scene) ?? Promise.all([json<Kind[]>("/models/folk/index.json"), json<Kind[]>("/models/folk/young.json"), json<Seats>("/models/folk/seats.json"), json<Coats>("/models/folk/coats.json"), json<Moves>("/models/folk/moves.json")]).then((all) => bodies(scene, ...all));
  known.set(scene, made);
  return made;
};
