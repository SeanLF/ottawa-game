import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { image, me, sunWay, uni } from "./core";
import type { Rows } from "./people/motion";

export interface Seat { table: number; raise: Record<string, number>; heads: Record<string, [x: number, y: number, z: number, tilt: number][]>; skull: { at: [number, number, number]; size: [number, number, number] } }
export interface Seats { rows: Record<string, Rows>; stop: number; people: Record<string, Seat> }
export interface Kind { id: string; bones: number; frames: number; acts: Record<string, [first: number, count: number, fps: number, speed: number]>; tall: number }
const NEAR = 26, ROOM = 40;
const skin = `
attribute vec4 act; attribute vec4 joints; attribute vec4 shares; uniform sampler2D uBones; uniform float uT;
mat4 boneAt(float b, float row) { ivec2 o = ivec2(int(b + 0.5) * 3, int(row + 0.5)); return transpose(mat4(texelFetch(uBones, o, 0), texelFetch(uBones, o + ivec2(1, 0), 0), texelFetch(uBones, o + ivec2(2, 0), 0), vec4(0.0, 0.0, 0.0, 1.0))); }
mat4 poseAt(float row) { return boneAt(joints.x, row) * shares.x + boneAt(joints.y, row) * shares.y + boneAt(joints.z, row) * shares.z; }
mat4 posed() { float f = uT * act.z + act.w, i = floor(f); return poseAt(act.x + mod(i, act.y)) * (1.0 - f + i) + poseAt(act.x + mod(i + 1.0, act.y)) * (f - i); }`;
const dress = <M extends THREE.Material>(material: M, bones: THREE.Texture, flat: boolean): M => {
  material.customProgramCacheKey = () => `folk${flat}`;
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nploughed = 1.0;");
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uT: uni.uT, uBones: { value: bones }, uSun: { value: sunWay } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${skin}\nuniform vec3 uSun;`).replace("#include <beginnormal_vertex>", "mat4 pose = posed(); vec3 objectNormal = mat3(pose) * normal;")
      .replace("#include <begin_vertex>", `vec3 transformed = (pose * vec4(position, 1.0)).xyz;${flat ? "vec4 there = instanceMatrix * vec4(transformed, 1.0); float up = max(0.0, there.y - instanceMatrix[3].y); there.xz -= uSun.xz / uSun.y * up; there.y = instanceMatrix[3].y + 0.035; transformed = (inverse(instanceMatrix) * there).xyz;" : ""}`);
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const bodies = (scene: THREE.Scene, list: Kind[], seats: Seats) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const looks = list.map(() => null as null | { near: THREE.InstancedMesh; far: THREE.InstancedMesh; shade: THREE.InstancedMesh });
  const dressed = async (kind: Kind, k: number) => {
    const raw = (url: string) => fetch(url).then((r) => r.arrayBuffer()), [map, bones, ride, ...shapes] = await Promise.all([image(`/models/folk/${kind.id}.webp`, true, 0, false) as Promise<THREE.Texture>, raw(`/models/folk/${kind.id}.bones`), raw(`/models/folk/seat-${seats.people[kind.id].table}.pose`), loader.loadAsync(`/models/folk/${kind.id}-near.glb`), loader.loadAsync(`/models/folk/${kind.id}-far.glb`)]);
    const wide = kind.bones * 12, rows = new Uint16Array((bones.byteLength + ride.byteLength) / 2);
    rows.set(new Uint16Array(bones));
    rows.set(new Uint16Array(ride), kind.frames * wide);
    const table = new THREE.DataTexture(rows, kind.bones * 3, rows.length / wide, THREE.RGBAFormat, THREE.HalfFloatType);
    table.needsUpdate = true;
    const body = dress(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.86, side: THREE.DoubleSide }), table, false), dark = dress(new THREE.ShadowMaterial({ color: 0x0b1420, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }), table, true);
    const [close, away] = shapes.map(({ scene: s }) => {
      let g = new THREE.BufferGeometry();
      s.traverse((o) => { if (o instanceof THREE.Mesh) g = o.geometry; });
      g.setAttribute("joints", g.getAttribute("skinIndex"));
      g.setAttribute("shares", g.getAttribute("skinWeight"));
      g.deleteAttribute("skinIndex");
      g.deleteAttribute("skinWeight");
      return g;
    });
    const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const own = g.clone(), mesh = new THREE.InstancedMesh(own, m, ROOM);
      own.setAttribute("act", new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    looks[k] = { near: many(close, body), far: many(away, body), shade: many(away, dark) };
  };
  list.forEach((kind, k) => { setTimeout(() => { dressed(kind, k).catch((e) => { console.warn("no person", kind.id, String(e)); }); }, k * 60); });
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let drawn = -1;
  const begin = () => {
    if (drawn === uni.uT.value) return;
    drawn = uni.uT.value;
    for (const l of looks) if (l) for (const m of [l.near, l.far, l.shade]) { m.count = 0; m.visible = false; }
  };
  const set = (kind: number, x: number, y: number, at4: THREE.Matrix4, act: ArrayLike<number>) => {
    const look = looks[kind], ex = x - me.x, ey = y - me.y, far = Math.hypot(ex, ey);
    if (!look || (far > 6 && (ex * Math.cos(me.look) + ey * Math.sin(me.look)) / far < 0.25)) return;
    for (const m of [far + me.lift < NEAR ? look.near : look.far, far < 70 ? look.shade : null]) if (m && m.count < ROOM) { m.setMatrixAt(m.count, at4); m.geometry.attributes.act.setXYZW(m.count, act[0], act[1], act[2], act[3]); m.count += 1; m.visible = true; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.act.needsUpdate = true; }
  };
  return { list, seats, begin, set, put: (kind: number, x: number, y: number, z: number, face: number, tall: number, act: ArrayLike<number>) => { set(kind, x, y, place.compose(at.set(x, z, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(tall)), act); } };
};
export type Company = ReturnType<typeof bodies>;
const known = new WeakMap<THREE.Scene, Promise<Company>>(), json = <T,>(url: string): Promise<T> => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r.json() as Promise<T>; });
export const company = (scene: THREE.Scene): Promise<Company> => {
  const made = known.get(scene) ?? Promise.all([json<Kind[]>("/models/folk/index.json"), json<Seats>("/models/folk/seats.json")]).then(([list, seats]) => bodies(scene, list, seats));
  known.set(scene, made);
  return made;
};
