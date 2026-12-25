import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { contact } from "./contact";
import { eating } from "./court";
import { fill, hall, type Piece, type Put } from "./furnish";
import type { Plan } from "./plan";
import { MADE, made } from "./made";
import { beside, panels } from "./sides";
import { grove, brook, KERB, type Reach, type Tree, WATER } from "./grove";
import { due, type Island, laid, search } from "./islands";
import { planted } from "./plants";
import { world } from "../world";
import type { Put as Lay, Work } from "./ready";

const NEAR = 55, OTHER = 26, CELL = 4, EACH = 3;
const key = (x: number, y: number) => Math.floor(x / CELL) * 4096 + Math.floor(y / CELL);
export interface Green { trees: Tree[]; water: Map<number, Reach[]>; islands: Map<number, Island[]> }
export const garden = function* (plan: Plan): Generator<"more", Green> {
  const trees = grove(plan), water: Green["water"] = new Map(), islands: Green["islands"] = new Map();
  for (const s of plan.stories) { yield "more"; water.set(s.level, brook(s, plan, trees)); yield "more"; islands.set(s.level, yield* search(s, plan, trees, water.get(s.level) ?? [])); }
  return { trees, water, islands };
};
/** The circles that keep people out of a thing: several for a long one. */
export const ground = (p: Put): Put[] => {
  const long = Math.max(p.w, p.d), deep = Math.min(p.w, p.d) / 2;
  if (p.size || long < 1.95) return [p];
  const n = Math.ceil(long / 0.9), c = Math.cos(p.turn), q = Math.sin(p.turn);
  return Array.from({ length: n }, (_, k) => { const u = ((k + 0.5) / n - 0.5) * Math.max(0, long - deep) , wide = p.w >= p.d; return { ...p, x: p.x + (wide ? -q : c) * u, y: p.y + (wide ? c : q) * u, r: Math.max(0.3, deep * 0.95) }; });
};
export interface Goods { step: (x: number, y: number, z: number) => void; puts: readonly Put[]; posts: (x: number, y: number, z: number) => readonly Put[] }
const NONE: readonly Put[] = [];
const shapes = new Map<string, Promise<THREE.Group>>();
export const things = function* (list: Piece[], plan: Plan, garden: Green | null, bring: Lay, ready: (g: Goods) => void): Work {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), kinds = new Map<string, Put[]>(), banks: Put[] = [], cells = new Map<number, Put[]>();
  const drawn: { puts: Put[]; meshes: { m: THREE.InstancedMesh; own: THREE.Matrix4 }[] }[] = [], turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), spot = new THREE.Vector3(), full = new THREE.Matrix4();
  let last = [1e9, 1e9, 1e9], waiting = 0, month = 0;
  const lay = (k: number) => {
    const { puts, meshes } = drawn[k], [x, y, z] = last;
    let n = 0;
    for (const p of puts) {
      if (!due(p.month, month)) continue;
      if (Math.hypot(p.x - x, p.y - y) > (Math.abs(p.z - z) < 2.5 ? NEAR : OTHER)) continue;
      at.compose(spot.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.turn + Math.PI / 2), one.setScalar(p.size ?? 1));
      for (const { m, own } of meshes) m.setMatrixAt(n, full.multiplyMatrices(at, own));
      n += 1;
    }
    for (const { m } of meshes) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  };
  const goods: Goods = {
    puts: [],
    step: (x, y, z) => {
      if (Math.hypot(last[0] - x, last[1] - y) > 5 || Math.abs(last[2] - z) > 1 || month !== world.get().month) { last = [x, y, z]; month = world.get().month; waiting = drawn.length; }
      for (let k = 0; k < EACH && waiting > 0; k += 1) { waiting -= 1; lay(waiting); }
    },
    posts: (x, y, z) => { const near = cells.get(key(x, y)); return near ? near.filter((p) => Math.abs(p.z - z) < 1.5 && due(p.month, month)) : NONE; },
  };
  for (const s of plan.stories) {
    for (const [k, r] of s.rooms.entries()) { for (const p of fill(r, s.floor, list, k + 1 + s.level * 400, plan.doors.filter((d) => d.level === s.level).map((d) => d.at))) kinds.set(p.id, [...(kinds.get(p.id) ?? []), p]); yield "more"; }
    const wet = garden?.water.get(s.level) ?? [], edge = [...beside(s, panels(s, plan)), ...(garden?.trees ?? []).filter((t) => t.z === s.floor).map((t, k): Put => ({ id: "tree_big", x: t.x, y: t.y, z: t.z, turn: k * 1.9, r: t.r, w: t.r * 1.8, d: t.r * 1.8, size: t.size })), ...(garden?.islands.get(s.level) ?? []).flatMap(laid), ...eating(s, !!garden)];
    for (const p of [...edge, ...hall(s, list, plan).filter((p) => edge.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > Math.max(q.r, q.w / 2) + p.r + 1.1) && wet.every((r) => r.line.every(([x, y]) => Math.hypot(x - p.x, y - p.y) > p.r + WATER + KERB + 0.9)))]) kinds.set(p.id, [...(kinds.get(p.id) ?? []), p]);
    for (const { line } of wet) line.forEach(([x, y], k) => { if (k % 2 === 0) banks.push({ id: "water", x, y, z: s.floor, turn: 0, r: WATER + KERB, w: 0, d: 0 }); });
    yield "more";
  }
  for (const p of [...[...kinds.values()].flat().flatMap(ground), ...banks]) for (const i of [-CELL, 0, CELL]) for (const j of [-CELL, 0, CELL]) { const k = key(p.x + i, p.y + j), had = cells.get(k); if (had) had.push(p); else cells.set(k, [p]); }
  goods.puts = [...kinds.values()].flat();
  yield* bring(contact(goods.puts.filter((p) => !p.month && p.id !== "tree_bed" && p.id !== "menu")));
  ready(goods);
  yield "frame";
  const came: { puts: Put[]; root: THREE.Group }[] = [];
  let left = 0;
  for (const piece of list) {
    const puts = kinds.get(piece.id);
    if (!puts) continue;
    left += 1;
    const url = piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`, had = shapes.get(url) ?? (piece.file.startsWith(MADE) ? Promise.resolve(made(piece.id)) : loader.loadAsync(url).then((g) => planted(piece.id, g.scene)));
    shapes.set(url, had);
    had.then((root) => { came.push({ puts, root }); }, (e) => { left -= 1; console.warn("no", piece.id, String(e)); });
  }
  while (left > 0) {
    if (!came.length) { yield "wait"; continue; }
    const batch = came.splice(0), group = new THREE.Group(), next: typeof drawn = [];
    left -= batch.length;
    for (const { puts, root } of batch) {
      const meshes: (typeof drawn)[number]["meshes"] = [];
      root.updateMatrixWorld(true);
      root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const m = new THREE.InstancedMesh(o.geometry, o.material, puts.length); m.frustumCulled = false; m.count = 0; m.visible = false; meshes.push({ m, own: o.matrixWorld.clone() }); });
      for (const { m } of meshes) group.add(m);
      next.push({ puts, meshes });
      yield "more";
    }
    yield* bring(group);
    for (const one of next) { drawn.push(one); lay(drawn.length - 1); yield "frame"; }
  }
};
