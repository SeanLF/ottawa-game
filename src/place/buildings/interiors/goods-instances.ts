import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { world } from "../../../base/core/world-settings.ts";
import { ground } from "./collision-posts.ts";
import { contact } from "./contact-shadows.ts";
import { type Eye, inOrder } from "./draw-order.ts";
import type { Piece, Put } from "./furnish.ts";
import { furnishing } from "./furnishing-loader.ts";
import type { Put as Lay, Work } from "./incremental-loading.ts";
import { due } from "./islands.ts";
import { planted } from "./plants.ts";
import { MADE, made } from "./procedural-pieces.ts";
import type { Shelves } from "./shelves.ts";
import { alike, type Pictures } from "./texture-dedupe.ts";

const NEAR = 55,
  OTHER = 26,
  CELL = 4,
  EACH = 3,
  SOME = 120;
const key = (x: number, y: number) => Math.floor(x / CELL) * 4096 + Math.floor(y / CELL);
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
  { kinds, banks }: Shelves,
  bring: Lay,
  ready: (g: Goods) => void,
  {
    eye,
    seen = () => {},
    skin = (m) => m,
    kept: { shapes, pictures, brings } = common,
  }: {
    eye: () => Eye;
    seen?: () => void;
    skin?: (m: THREE.Material) => THREE.Material;
    kept?: Kept;
  },
): Work {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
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
  const from = eye();
  let last = [from.x, from.y, from.z],
    next = 0,
    { month } = world.get();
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
        next = 0;
      }
      for (let k = 0; k < EACH && next < drawn.length; k += 1) {
        lay(next);
        next += 1;
      }
    },
    posts: (x, y, z) => {
      const near = cells.get(key(x, y));
      return near ? near.filter((p) => Math.abs(p.z - z) < 1.5 && due(p.month, month)) : NONE;
    },
  };
  const putsOf = (p: Piece): Put[] => kinds.get(p.id) ?? [];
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
  const stocks = function* (pieces: readonly Piece[]): Work {
    const came: { puts: Put[]; root: THREE.Group; goods: boolean }[] = [];
    let left = pieces.length;
    for (const piece of pieces) {
      yield "more";
      const url = piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`,
        had =
          shapes.get(url) ??
          (piece.file.startsWith(MADE)
            ? Promise.resolve(made(piece.id))
            : furnishing(loader, url).then(async (g) => {
                await alike(g, pictures);
                brings?.(g.scene);
                return planted(piece.id, g.scene);
              }));
      shapes.set(url, had);
      had.then(
        (root) => {
          came.push({ puts: putsOf(piece), root, goods: piece.file.startsWith("/models/goods/") });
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
        fresh: typeof drawn = [];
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
        fresh.push({ puts, goods, meshes });
        yield "more";
      }
      yield* bring(group);
      for (const one of fresh) {
        if (next === drawn.length) next += 1;
        drawn.push(one);
        lay(drawn.length - 1);
        yield "frame";
      }
    }
  };
  const held = list.filter((p) => kinds.has(p.id)),
    near = inOrder(held, putsOf, from);
  yield* stocks(near.seen);
  seen();
  const then = inOrder(near.rest, putsOf, eye());
  yield* stocks([...then.seen, ...then.rest]);
};
