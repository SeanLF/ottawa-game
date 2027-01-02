import { mkdirSync, statSync } from "node:fs";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";
import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { carvings } from "./carving-designs.ts";
import { type Shape, type Skin, whole } from "./distance-shapes.ts";

const [out, ...only] = process.argv.slice(2),
  FILE = "carved-1.glb",
  STEP = 0.018,
  BLOCK = 8,
  MOST = 0.7,
  WANT = { near: 16000, far: 2600 },
  GATE = 1.7;
await Promise.all([MeshoptEncoder.ready, S.ready]);
mkdirSync(out, { recursive: true });
const span = (parts: Shape[]): number[][] => {
  const low = [1e9, 1e9, 1e9],
    high = [-1e9, -1e9, -1e9];
  for (const { mid, reach, cut } of parts)
    if (!cut)
      for (let k = 0; k < 3; k += 1) {
        low[k] = Math.min(low[k], mid[k] - reach);
        high[k] = Math.max(high[k], mid[k] + reach);
      }
  return [low, high];
};
const surface = (parts: Shape[], step: number) => {
  const skin = whole(parts),
    [low, high] = span(parts);
  low[1] = Math.max(low[1], -0.05);
  const n = Math.ceil(Math.max(...low.map((v, k) => high[k] - v)) / step / BLOCK) * BLOCK + 2 * BLOCK,
    half = n / 2,
    mid = low.map((v, k) => (v + high[k]) / 2),
    cubes = new MarchingCubes(n, new MeshBasicMaterial(), false, false, 900000),
    at = (k: number, axis: number) => mid[axis] + (k - half) * step,
    near = BLOCK * step * 0.5 * Math.sqrt(3) * 1.5;
  cubes.isolation = 0;
  for (let c = 0; c < n; c += BLOCK)
    for (let b = 0; b < n; b += BLOCK)
      for (let a = 0; a < n; a += BLOCK) {
        const d = skin(at(a + BLOCK / 2, 0), at(b + BLOCK / 2, 1), at(c + BLOCK / 2, 2)),
          close = Math.abs(d) < near;
        for (let z = c; z < c + BLOCK; z += 1)
          for (let y = b; y < b + BLOCK; y += 1)
            for (let x = a; x < a + BLOCK; x += 1)
              cubes.field[z * n * n + y * n + x] = -(close ? skin(at(x, 0), at(y, 1), at(z, 2)) : d);
      }
  cubes.update();
  const count = cubes.count,
    place = new Float32Array(count * 3);
  for (let k = 0; k < count * 3; k += 1) place[k] = mid[k % 3] + cubes.positionArray[k] * half * step;
  cubes.geometry.dispose();
  return {
    skin,
    shape: mergeVertices(new BufferGeometry().setAttribute("position", new BufferAttribute(place, 3)), 1e-5),
  };
};
const slope = (skin: Skin, x: number, y: number, z: number, e = 0.007): number[] => {
  const g = [
      skin(x + e, y, z) - skin(x - e, y, z),
      skin(x, y + e, z) - skin(x, y - e, z),
      skin(x, y, z + e) - skin(x, y, z - e),
    ],
    l = Math.hypot(...g) || 1;
  return g.map((v) => v / l);
};
const deep = (skin: Skin, p: number[], n: number[]): number => {
  for (let s = 0.02; s < MOST; s += 0.02) if (skin(p[0] - n[0] * s, p[1] - n[1] * s, p[2] - n[2] * s) > 0) return s;
  return MOST;
};
const rod = ([a, b, r]: [number[], number[], number]): { at: number[]; up: number[]; index: number[] } => {
  const at = [],
    up = [],
    index = [],
    n = 6;
  for (let k = 0; k < n; k += 1) {
    const t = (k / n) * Math.PI * 2;
    for (const p of [a, b]) {
      at.push(p[0] + Math.cos(t) * r, p[1], p[2] + Math.sin(t) * r);
      up.push(Math.cos(t), 0, Math.sin(t));
    }
  }
  for (let k = 0; k < n; k += 1) {
    const p = k * 2,
      q = ((k + 1) % n) * 2;
    index.push(p, p + 1, q, q, p + 1, q + 1);
  }
  return { at, up, index };
};
const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)),
  buffer = doc.createBuffer(),
  scene = doc.createScene();
doc.getRoot().setDefaultScene(scene);
for (const [name, { parts, rods }] of Object.entries(carvings)) {
  if (only.length && !only.includes(name)) continue;
  const from = performance.now(),
    { skin, shape } = surface(parts(), name === "gate" ? STEP * GATE : STEP),
    at = new Float32Array(shape.attributes.position.array),
    faces = shape.index;
  if (!faces) throw new Error(`${name} has no faces`);
  const index = new Uint32Array(faces.array),
    said: string[] = [];
  for (const [level, want] of Object.entries(WANT)) {
    const [list] = S.simplify(index, at, 3, want * 3, level === "near" ? 0.004 : 0.03, ["Prune"]),
      [remap, count] = S.compactMesh(list),
      place: number[] = [],
      up: number[] = [],
      thick: number[] = [],
      all: number[] = [...list];
    remap.forEach((to, k) => {
      if (to === 0xffffffff) return;
      let p = [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]];
      const g = slope(skin, p[0], p[1], p[2]),
        d = skin(p[0], p[1], p[2]);
      p = p.map((v, q) => v - g[q] * Math.max(-0.01, Math.min(0.01, d)));
      place.splice(0, 0);
      for (let q = 0; q < 3; q += 1) {
        place[to * 3 + q] = p[q];
        up[to * 3 + q] = g[q];
      }
      thick[to] = deep(skin, p, g) / MOST;
    });
    if (rods && level === "near")
      for (const r of rods()) {
        const o = place.length / 3,
          one = rod(r);
        place.push(...one.at);
        up.push(...one.up);
        for (const i of one.index) all.push(o + i);
        for (let k = 0; k < one.at.length / 3; k += 1) thick.push(0.03);
      }
    const mesh = doc.createPrimitive().setMaterial(doc.createMaterial("ice"));
    for (const [key, list1, type] of [
      ["POSITION", place, "VEC3"],
      ["NORMAL", up, "VEC3"],
      ["_DEEP", thick, "SCALAR"],
    ] as [string, number[], "VEC3" | "SCALAR"][])
      mesh.setAttribute(key, doc.createAccessor().setType(type).setArray(new Float32Array(list1)).setBuffer(buffer));
    mesh.setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(all)).setBuffer(buffer));
    scene.addChild(doc.createNode(`${name}-${level}`).setMesh(doc.createMesh(`${name}-${level}`).addPrimitive(mesh)));
    said.push(`${level} ${all.length / 3} (${count})`);
  }
  console.log(`${name}: ${index.length / 3} > ${said.join(", ")}, ${((performance.now() - from) / 1000).toFixed(1)} s`);
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 14 }));
await new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder })
  .write(`${out}/${FILE}`, doc);
console.log((statSync(`${out}/${FILE}`).size / 1000).toFixed(0), "KB");
