import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, sunWay, uni } from "../core";
import { sendRows } from "../rows";
import { LAID } from "./bones.glsl";
import { shadow } from "./shadow";

export const PROPS = ["umbrella", "bag", "pram", "leash"] as const;
export type Prop = (typeof PROPS)[number];
const NEAR = 20, ROOM = 40, AXLES = ["vec2(0.15, 0.3)", "vec2(0.11, 0.98)"];
const paint = <M extends THREE.Material>(material: M, flat: boolean): M => {
  material.customProgramCacheKey = () => `prop${flat}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSun: { value: sunWay } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float _part; attribute vec4 own; uniform vec3 uSun; varying vec3 vPaint;`)
      .replace("#include <begin_vertex>", `vec3 transformed = position; vPaint = own.rgb; if (_part > 0.5) { vec2 axle = _part < 1.5 ? ${AXLES[0]} : ${AXLES[1]}; float grip = own.w / (_part < 1.5 ? 0.15 : 0.11), c = cos(grip), s = sin(grip); vec2 v = position.yz - axle; transformed.yz = axle + vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
${flat ? `float floorAt = own.x; ${LAID}` : ""}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vPaint;").replace("#include <color_fragment>", flat ? "ploughed = 1.0;" : "diffuseColor = vec4(vColor.rgb * (abs(vColor.a - 0.502) < 0.03 ? vPaint : vec3(1.0)), 1.0);\nploughed = 1.0;");
    if (flat) s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
  };
  return material;
};
const made = async (scene: THREE.Scene) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = async (id: Prop, level: string) => {
    const { scene: root } = await loader.loadAsync(`/models/folk/prop-${id}-${level}.glb`), out = new THREE.BufferGeometry();
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const g: THREE.BufferGeometry = o.geometry, count = g.getAttribute("position").count; for (const [name, size] of [["position", 3], ["normal", 3], ["color", 4], ["_part", 1]] as const) { const a = g.getAttribute(name), data = new Float32Array(count * size); for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q); out.setAttribute(name, new THREE.BufferAttribute(data, size)); } out.setIndex(g.getIndex()).applyMatrix4(o.matrixWorld); });
    return out;
  };
  const cloth = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }), false), dark = paint(shadow(), true);
  const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(g.clone(), m, ROOM);
    mesh.geometry.setAttribute("own", new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(mesh, { frustumCulled: false, receiveShadow: true, visible: false, count: 0 });
    scene.add(mesh);
    return mesh;
  };
  const kinds = Object.fromEntries(await Promise.all(PROPS.map(async (id) => { const [near, far] = await Promise.all([load(id, "near"), load(id, "far")]); return [id, { near: many(near, cloth), far: many(far, cloth), shade: many(far, dark) }]; }))) as Record<Prop, Record<"near" | "far" | "shade", THREE.InstancedMesh>>;
  let drawn = -1;
  const all = Object.values(kinds).flatMap((k) => Object.values(k)), add = (mesh: THREE.InstancedMesh, at: THREE.Matrix4, a: number, b: number, c: number, d: number) => { if (mesh.count >= ROOM) return; const { own } = mesh.geometry.attributes; mesh.setMatrixAt(mesh.count, at); own.setXYZW(mesh.count, a, b, c, d); mesh.count += 1; mesh.visible = true; sendRows(own as THREE.BufferAttribute, mesh.count); sendRows(mesh.instanceMatrix, mesh.count); };
  return {
    begin: () => { if (drawn === uni.uT.value) return; drawn = uni.uT.value; for (const m of all) { m.count = 0; m.visible = false; } },
    put: (kind: Prop, at: THREE.Matrix4, floor: number, { r, g, b }: THREE.Color, rolled = 0) => {
      const e = at.elements, ex = e[12] - me.x, ey = -e[14] - me.y, far = Math.hypot(ex, ey), { near, far: away, shade } = kinds[kind];
      if (far > 6 && ex * Math.cos(me.look) + ey * Math.sin(me.look) < 0.25 * far) return;
      add(far + me.lift < NEAR ? near : away, at, r, g, b, rolled);
      if (far < 70) add(shade, at, floor, 0, 0, rolled);
    },
  };
};
export type Props = Awaited<ReturnType<typeof made>>;
const known = new WeakMap<THREE.Scene, Promise<Props>>();
export const props = (scene: THREE.Scene): Promise<Props> => { const own = known.get(scene) ?? made(scene); known.set(scene, own); return own; };
