import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import rules from "./fine.json";
import { EACH, MOVES, WIDE } from "./fine.glsl.ts";
import { once } from "./once";

/** The fine face of somebody, from bake-fine.mjs: skin with real lids, lips and nose, two eyeballs, and where every corner goes when the face moves. */
export interface Fine { geometry: THREE.BufferGeometry; goes: THREE.DataTexture; /** The middle of each eyeball and its size, in metres. */ balls: THREE.Vector4[]; /** Which part of each row and each column of the picture it covers. */ spans: THREE.DataTexture }
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Every head has the same net, so a corner of one is that corner of another. */
export const fineOf = (id: string): Promise<Fine> => once(`fine ${id}`, async () => {
  const { scene } = await loader.loadAsync(`/models/folk/${rules.files}-${id}.glb`), mesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh, from = mesh.geometry, own = { ...mesh.userData, ...mesh.parent?.userData } as { at: number; goes: number; balls: [number, number, number, number][]; spans: number[] }, count = from.getAttribute("position").count, geometry = new THREE.BufferGeometry();
  for (const [name, of, size, by] of [["position", "position", 3, own.at], ["normal", "normal", 3, 1], ["uv", "uv", 2, 1], ["joints", "skinIndex", 4, 1], ["shares", "skinWeight", 4, 1], ["kind", "_kind", 2, 1]] as const) {
    const a = from.getAttribute(of), data = new Float32Array(count * size);
    for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q) * by;
    geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  geometry.setIndex(from.getIndex());
  const cells = new Uint16Array(WIDE * Math.ceil(count * EACH / WIDE) * 4), half = THREE.DataUtils.toHalfFloat;
  MOVES.forEach((_, m) => {
    const to = from.getAttribute(`_goes_${m}`), way = from.getAttribute(`_way_${m}`);
    for (let k = 0; k < count; k += 1) for (let q = 0; q < 3; q += 1) { cells[(k * EACH + m * 2) * 4 + q] = half(to.getComponent(k, q) * own.goes); cells[(k * EACH + m * 2 + 1) * 4 + q] = half(way.getComponent(k, q) * 2); }
  });
  from.dispose();
  const goes = new THREE.DataTexture(cells, WIDE, cells.length / 4 / WIDE, THREE.RGBAFormat, THREE.HalfFloatType), spans = new THREE.DataTexture(Uint16Array.from(own.spans, half), 1, rules.rows, THREE.RGBAFormat, THREE.HalfFloatType);
  spans.magFilter = spans.minFilter = THREE.LinearFilter;
  goes.needsUpdate = spans.needsUpdate = true;
  return { geometry, goes, spans, balls: own.balls.map((b) => new THREE.Vector4(...b)) };
});
const none = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
none.needsUpdate = true;
export const fineUniforms = () => ({ uGoes: { value: none as THREE.Texture }, uSpan: { value: none as THREE.Texture }, uFrom: { value: 0 }, uBalls: { value: [new THREE.Vector4(), new THREE.Vector4()] }, /** Half the width, height and depth of the head, and the kind of hat. */ uBrow: { value: new THREE.Vector4(0.08, 0.1, 0.1, 0) } });
export type FineUniforms = ReturnType<typeof fineUniforms>;
export const puts = (u: FineUniforms, f: Fine, from = 0): void => { u.uGoes.value = f.goes; u.uSpan.value = f.spans; u.uFrom.value = from; u.uBalls.value = f.balls; };
