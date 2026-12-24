import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TURN } from "./beacons";
import { sunWay, uni } from "./core";
import type { Machine } from "./plough";

export interface Yard { list: Machine[]; cars: THREE.BatchedMesh; shade: THREE.BatchedMesh; shapeAt: number[]; shadeAt: number[]; slots: number[] }
const paintwork = (own: boolean, lit: boolean) => {
  const m = own ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }) : new THREE.ShadowMaterial({ color: 0x0b1420, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  m.customProgramCacheKey = () => `ride${own}${lit}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSeason: uni.uSeason, uNight: uni.uNight, uT: uni.uT, uSun: { value: sunWay } });
    if (own) {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vBrake;").replace("#include <color_vertex>", "vColor = color; vec4 mine = getBatchingColor(getIndirectIndex(gl_DrawID)); if (abs(color.a - 0.5) < 0.1) vColor.rgb *= mine.rgb; vBrake = mine.a;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vBrake;").replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb; float kind = vColor.a; ploughed = 0.72;")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = abs(kind - 0.25) < 0.1 ? 0.06 : abs(kind - 0.5) < 0.1 ? 0.3 : 0.7;")
        .replace("#include <emissivemap_fragment>", "if (kind > 0.95) totalEmissiveRadiance += vec3(1.0, 0.03, 0.02) * (0.25 * uNight + 1.3 * vBrake); else if (kind > 0.68) totalEmissiveRadiance += vec3(1.0, 0.92, 0.78) * (0.15 + 2.6 * uNight);");
      if (lit) s.fragmentShader = s.fragmentShader.replace("varying float vBrake;", `varying float vBrake; uniform float uT; ${TURN}`).replace("if (kind > 0.95)", "if (abs(kind - 0.376) < 0.02) totalEmissiveRadiance += vec3(1.0, 0.36, 0.01) * (0.5 + 1.6 * pow(0.5 + 0.5 * sin(turnAt(1.0)), 4.0)); else if (kind > 0.95)");
    } else {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uSun;").replace("#include <begin_vertex>", "vec3 transformed = vec3(position); { mat3 own = mat3(getBatchingMatrix(getIndirectIndex(gl_DrawID))); vec3 low = transpose(own) * uSun; float up = max(0.0, transformed.y); transformed.xz -= low.xz / max(low.y, 0.08) * up; transformed.y = 0.03; }");
      s.fragmentShader = s.fragmentShader.replace("1.0 - getShadowMask()", "getShadowMask()");
    }
  };
  return m;
};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const garage = async (scene: THREE.Scene, all: Machine[], most: number, lit: boolean): Promise<Yard> => {
  const shapes = await Promise.all(all.flatMap((c) => ["near", "far"].map((t) => loader.loadAsync(`/models/rides/${c.id}-${t}.glb?2`)))), geometry = shapes.map(({ scene: s }) => { let g = new THREE.BufferGeometry(), at = new THREE.Matrix4(); s.updateMatrixWorld(true); s.traverse((o) => { if (o instanceof THREE.Mesh) { g = o.geometry; at = o.matrixWorld; } }); return { g, at }; });
  const plain = geometry.map(({ g, at }) => { const out = new THREE.BufferGeometry(); for (const name of ["position", "normal", "color"]) { const a = g.getAttribute(name), size = name === "color" ? 4 : 3, own = new Float32Array(a.count * size); for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) own[k * size + q] = a.getComponent(k, q); out.setAttribute(name, new THREE.BufferAttribute(own, size)); } out.setIndex(g.getIndex()); return out.applyMatrix4(at); });
  const total = (pick: (g: THREE.BufferGeometry) => number) => plain.reduce((a, g) => a + pick(g), 0), bed = (own: boolean) => { const m = new THREE.BatchedMesh(most, total((g) => g.attributes.position.count), total((g) => g.getIndex()?.count ?? 0), paintwork(own, lit)); m.sortObjects = false; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; };
  const cars = bed(true), shade = bed(false), shapeAt = plain.map((g) => cars.addGeometry(g)), shadeAt = plain.map((g) => shade.addGeometry(g)), slots: number[] = [];
  shade.renderOrder = 3;
  for (let k = 0; k < most; k += 1) { cars.addInstance(shapeAt[0]); shade.addInstance(shadeAt[1]); cars.setVisibleAt(k, false); shade.setVisibleAt(k, false); cars.setColorAt(k, new THREE.Vector4(1, 1, 1, 0) as unknown as THREE.Color); slots.push(k); }
  return { list: all, cars, shade, shapeAt, shadeAt, slots };
};
