import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { BladeId } from "./blades.ts";

const toned = (g: THREE.BufferGeometry, tone: number, shine = 0): THREE.BufferGeometry => {
  const c = new THREE.Color(tone), n = g.getAttribute("position").count, bare = g.index ? g.toNonIndexed() : g, many = bare.getAttribute("position").count;
  bare.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: Math.max(n, many) }, () => [c.r, c.g, c.b]).flat(), 3));
  bare.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: Math.max(n, many) }, () => [0, shine]).flat(), 2));
  return bare;
};
const turned = (line: [r: number, y: number][], tone: number, sides = 20, shine = 0) => toned(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), sides), tone, shine);
const ASH = 0xb98a55, BURNT = 0x6d4426, TAPE = 0x2a2624, LEATHER = 0x4a2d1c, BRASS = 0xb08a3e, STEEL = 0xc9ced2;
/** The bat of ash wood with a taped handle. As with the rackets the end of the handle is at the origin and the head up. */
const bat = (): THREE.BufferGeometry => mergeGeometries([
  turned([[0, -0.012], [0.022, -0.01], [0.025, 0], [0.022, 0.012], [0.0135, 0.02]], BURNT),
  turned([[0.0145, 0.02], [0.0152, 0.05], [0.0148, 0.1], [0.0154, 0.15], [0.0148, 0.2], [0.0155, 0.27]], TAPE),
  turned([[0.0135, 0.27], [0.0155, 0.34], [0.021, 0.44], [0.0285, 0.54], [0.0325, 0.63], [0.0335, 0.72]], ASH, 24),
  turned([[0.0337, 0.72], [0.0337, 0.735]], BURNT, 24),
  turned([[0.0335, 0.735], [0.0325, 0.8], [0.029, 0.832], [0.02, 0.846], [0, 0.85]], ASH, 24),
]);
/** A plain straight sword: one long blade with a flat groove, a cross guard and a round pommel. */
const sword = (): THREE.BufferGeometry => {
  const wide = 0.024, thick = 0.0042, foot = 0.205, tip = 0.98, point = 0.89, at: number[] = [], ring = (y: number, w: number, d: number): [number, number, number][] => [[-w, y, 0], [-w * 0.28, y, d], [w * 0.28, y, d], [w, y, 0], [w * 0.28, y, -d], [-w * 0.28, y, -d]];
  const rings = [ring(foot, wide, thick), ring(0.6, wide * 0.92, thick * 0.9), ring(point, wide * 0.8, thick * 0.7), ring(0.945, wide * 0.42, thick * 0.45), ring(tip, 0.0006, 0.0004)];
  for (let k = 0; k + 1 < rings.length; k += 1) for (let q = 0; q < 6; q += 1) { const [a, b, c, d] = [rings[k][q], rings[k][(q + 1) % 6], rings[k + 1][(q + 1) % 6], rings[k + 1][q]]; at.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const blade = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  blade.computeVertexNormals();
  const guard = new THREE.CapsuleGeometry(0.0085, 0.15, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.198, 0), wrap = Array.from({ length: 9 }, (_, k): [number, number] => [k % 2 ? 0.0148 : 0.0134, 0.035 + k * 0.0185]);
  return mergeGeometries([toned(blade, STEEL, 1), toned(guard, BRASS, 0.8), turned([[0, 0.03], ...wrap, [0.012, 0.19]], LEATHER, 14), toned(new THREE.SphereGeometry(0.0215, 14, 10).scale(1, 0.85, 0.75).translate(0, 0.016, 0), BRASS, 0.8)]);
};
export const shapes: Record<BladeId, () => THREE.BufferGeometry> = { bat, sword };
/** Wood and steel in one material: `uv.y` says how much of it is metal. */
export const stuff = (): THREE.MeshStandardMaterial => Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), {
  customProgramCacheKey: () => "blade",
  onBeforeCompile: (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vSteel;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSteel = uv.y;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSteel;").replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.24, vSteel);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.75 * vSteel;");
  },
});
