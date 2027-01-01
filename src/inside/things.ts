import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { alike, type Pictures } from "./alike.ts";
import { contact } from "./contact";
import { eating } from "./court";
import { fillOf, hallOf, type Piece, type Put } from "./furnish";
import { goodsFor } from "./goods.ts";
import type { Plan } from "./plan";
import { MADE, made } from "./made";
import { beside, panels } from "./sides";
import { brookOf, groveOf, KERB, type Reach, type Tree, WATER } from "./grove";
import { due, type Island, laid, search } from "./islands";
import { planted } from "./plants";
import { ground } from "./rounds";
import { world } from "../core/world";
import type { Put as Lay, Work } from "./ready";

const NEAR = 55,
  OTHER = 26,
  CELL = 4,
  EACH = 3,
  SOME = 120;
const key = (x: number, y: number) => Math.floor(x / CELL) * 4096 + Math.floor(y / CELL);
export interface Green {
  trees: Tree[];
  water: Map<number, Reach[]>;
  islands: Map<number, Island[]>;
}
export const garden = function* (plan: Plan): Generator<"more", Green> {
  const trees = yield* groveOf(plan),
    water: Green["water"] = new Map(),
    islands: Green["islands"] = new Map();
  for (const s of plan.stories) {
    yield "more";
    water.set(s.level, yield* brookOf(s, plan, trees));
    yield "more";
    islands.set(s.level, yield* search(s, plan, trees, water.get(s.level) ?? []));
  }
  return { trees, water, islands };
};
export interface Goods {
  step: (x: number, y: number, z: number) => void;
  puts: readonly Put[];
  posts: (x: number, y: number, z: number) => readonly Put[];
}
const NONE: readonly Put[] = [];
export interface Kept {
  shapes: Map<string, Promise<THREE.Group>>;
  pictures: Pictures;
  brings?: (file: THREE.Object3D) => void;
}
const common: Kept = { shapes: new Map(), pictures: new Map() };
const levelOf = (o: THREE.Object3D, root: THREE.Group, goods: boolean): "all" | "near" | "far" => {
  if (!goods) return "all";
  let node: THREE.Object3D | null = o,
    name = o.name;
  while (node.parent && node.parent !== root) {
    node = node.parent;
    name = node.name;
  }
  return name.endsWith("-far") ? "far" : "near";
};
export const things = function* (
  list: Piece[],
  plan: Plan,
  garden: Green | null,
  bring: Lay,
  ready: (g: Goods) => void,
  skin: (m: THREE.Material) => THREE.Material = (m) => m,
  { shapes, pictures, brings }: Kept = common,
): Work {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    kinds = new Map<string, Put[]>(),
    add = (p: Put): void => {
      const had = kinds.get(p.id);
      if (had) had.push(p);
      else kinds.set(p.id, [p]);
    },
    banks: Put[] = [],
    cells = new Map<number, Put[]>();
  const drawn: {
      puts: Put[];
      goods: boolean;
      meshes: { m: THREE.InstancedMesh; own: THREE.Matrix4; lod: "all" | "near" | "far" }[];
    }[] = [],
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at = new THREE.Matrix4(),
    one = new THREE.Vector3(1, 1, 1),
    spot = new THREE.Vector3(),
    colour = new THREE.Color(),
    full = new THREE.Matrix4();
  let last = [1e9, 1e9, 1e9],
    waiting = 0,
    month = 0;
  const lay = (k: number) => {
    const { puts, meshes, goods: isGoods } = drawn[k],
      [x, y, z] = last,
      counts = new Map<THREE.InstancedMesh, number>(),
      tinted = puts.some((p) => p.tint);
    for (const p of puts) {
      if (!due(p.month, month)) continue;
      const away = Math.hypot(p.x - x, p.y - y);
      if (isGoods ? away > 40 : away > (Math.abs(p.z - z) < 2.5 ? NEAR : OTHER)) continue;
      at.compose(spot.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.turn + Math.PI / 2), one.setScalar(p.size ?? 1));
      const lod = !isGoods ? "all" : away <= 12 ? "near" : "far";
      for (const { m, own, lod: each } of meshes) {
        if (each !== "all" && each !== lod) continue;
        const n = counts.get(m) ?? 0;
        m.setMatrixAt(n, full.multiplyMatrices(at, own));
        if (tinted) {
          const [r, g, b] = p.tint ?? [1, 1, 1];
          m.setColorAt(n, colour.setRGB(r, g, b));
        }
        counts.set(m, n + 1);
      }
    }
    for (const { m } of meshes) {
      const n = counts.get(m) ?? 0;
      m.count = n;
      m.visible = n > 0;
      m.instanceMatrix.needsUpdate = true;
      m.boundingSphere = null;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  const goods: Goods = {
    puts: [],
    step: (x, y, z) => {
      if (Math.hypot(last[0] - x, last[1] - y) > 5 || Math.abs(last[2] - z) > 1 || month !== world.get().month) {
        last = [x, y, z];
        month = world.get().month;
        waiting = drawn.length;
      }
      for (let k = 0; k < EACH && waiting > 0; k += 1) {
        waiting -= 1;
        lay(waiting);
      }
    },
    posts: (x, y, z) => {
      const near = cells.get(key(x, y));
      return near ? near.filter((p) => Math.abs(p.z - z) < 1.5 && due(p.month, month)) : NONE;
    },
  };
  for (const s of plan.stories) {
    for (const [k, r] of s.rooms.entries()) {
      const seed = k + 1 + s.level * 400,
        placed =
          r.puts ??
          (yield* fillOf(
            r,
            s.floor,
            list,
            seed,
            plan.doors.filter((d) => d.level === s.level).map((d) => d.at),
          ));
      for (const p of placed) add(p);
      for (const p of goodsFor(r.kind, r.group, placed, seed)) add(p);
      yield "more";
    }
    const wet = garden?.water.get(s.level) ?? [],
      sides = beside(s, panels(s, plan));
    yield "more";
    const edge = [
      ...sides,
      ...(garden?.trees ?? [])
        .filter((t) => t.z === s.floor)
        .map(
          (t, k): Put => ({
            id: "tree_big",
            x: t.x,
            y: t.y,
            z: t.z,
            turn: k * 1.9,
            r: t.r,
            w: t.r * 1.8,
            d: t.r * 1.8,
            size: t.size,
          }),
        ),
      ...(garden?.islands.get(s.level) ?? []).flatMap(laid),
      ...eating(s, !!garden),
    ];
    yield "more";
    const more = yield* hallOf(s, list, plan);
    for (const p of [
      ...edge,
      ...more.filter(
        (p) =>
          edge.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > Math.max(q.r, q.w / 2) + p.r + 1.1) &&
          wet.every((r) => r.line.every(([x, y]) => Math.hypot(x - p.x, y - p.y) > p.r + WATER + KERB + 0.9)),
      ),
    ])
      add(p);
    for (const { line } of wet)
      line.forEach(([x, y], k) => {
        if (k % 2 === 0) banks.push({ id: "water", x, y, z: s.floor, turn: 0, r: WATER + KERB, w: 0, d: 0 });
      });
    yield "more";
  }
  goods.puts = [...kinds.values()].flat().filter((p) => !p.goods);
  yield "more";
  for (const [n, p] of [...goods.puts.flatMap(ground), ...banks].entries()) {
    if (n % SOME === SOME - 1) yield "more";
    for (const i of [-CELL, 0, CELL])
      for (const j of [-CELL, 0, CELL]) {
        const k = key(p.x + i, p.y + j),
          had = cells.get(k);
        if (had) had.push(p);
        else cells.set(k, [p]);
      }
  }
  yield "more";
  const shade = contact(goods.puts.filter((p) => !p.month && !p.hangs && p.id !== "tree_bed" && p.id !== "menu"));
  yield "more";
  yield* bring(shade);
  ready(goods);
  yield "frame";
  const came: { puts: Put[]; root: THREE.Group; goods: boolean }[] = [];
  let left = 0;
  for (const piece of list) {
    const puts = kinds.get(piece.id);
    if (!puts) continue;
    left += 1;
    yield "more";
    const url = piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`,
      had =
        shapes.get(url) ??
        (piece.file.startsWith(MADE)
          ? Promise.resolve(made(piece.id))
          : loader.loadAsync(url).then(async (g) => {
              await alike(g, pictures);
              brings?.(g.scene);
              return planted(piece.id, g.scene);
            }));
    const goods = piece.file.startsWith("/models/goods/");
    shapes.set(url, had);
    had.then(
      (root) => {
        came.push({ puts, root, goods });
      },
      (e) => {
        left -= 1;
        if (shapes.get(url) === had) shapes.delete(url);
        console.warn("no", piece.id, String(e));
      },
    );
  }
  while (left > 0) {
    if (!came.length) {
      yield "wait";
      continue;
    }
    const batch = came.splice(0),
      group = new THREE.Group(),
      next: typeof drawn = [];
    left -= batch.length;
    for (const { puts, root, goods } of batch) {
      const meshes: (typeof drawn)[number]["meshes"] = [];
      yield "more";
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const m = new THREE.InstancedMesh(
          o.geometry,
          Array.isArray(o.material) ? o.material.map(skin) : skin(o.material),
          puts.length,
        );
        m.count = 0;
        m.visible = false;
        meshes.push({ m, own: o.matrixWorld.clone(), lod: levelOf(o, root, goods) });
      });
      for (const { m } of meshes) group.add(m);
      next.push({ puts, goods, meshes });
      yield "more";
    }
    yield* bring(group);
    for (const one of next) {
      drawn.push(one);
      lay(drawn.length - 1);
      yield "frame";
    }
  }
};
