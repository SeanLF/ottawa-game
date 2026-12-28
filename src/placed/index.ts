import { SOLAR } from "../cities/city";
import { modelOf } from "../packed/binary";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { room } from "../draw/batch";
import { type Circle, sight } from "../city/sight";
import { me, uni } from "../core/core";
import { past } from "../core/past";
import type { Post } from "../core/room.ts";
import { roofHeight } from "../design/roofs";
import { live } from "../shell/live";
import { fire } from "./fire";
import { type Hearth, hearths } from "./hearths";
import models from "./models.json";
import type { Model } from "./models.ts";
import { LOANED, loan } from "./loan";
import {
  dressed,
  FARTHEST,
  here,
  LEVELS,
  type Level,
  levelAt,
  type PostCache,
  postKey,
  postsFor,
  type Row,
  spread,
  unfold,
  type World,
} from "./rows";
import { skin } from "./skin";

interface Land {
  height: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
  settled: (x: number, y: number) => boolean;
}
interface Standing {
  row: Row;
  wears: string | null;
  bed: Bed;
  instance: number;
  z: number | null;
  cache: PostCache | null;
  shown: string;
  level: Level | null;
  extra: ReturnType<typeof fire> | null;
  keys: Record<Level, string>;
  wide: number;
  field: Field;
}
interface Field {
  rows: Set<Standing>;
  ball: THREE.Sphere | null;
}
interface Bed {
  world: World;
  mesh: THREE.BatchedMesh;
  ids: Map<string, number>;
  free: number[];
}
const KIND = models as unknown as Record<string, Model>,
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  shapes = new Map<string, THREE.BufferGeometry | null>(),
  sizes = new Map<string, number>(),
  rows = new Map<string, Standing>(),
  START = { pieces: 512, vertices: 30000, indices: 65000 };
const fetchShape = async (key: string) => {
  const { scene } = await modelOf(loader, `/models/kit/placed-${key}.glb`),
    mesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh,
    from = mesh.geometry,
    n = from.attributes.position.count,
    at = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    tone = new Uint16Array(n * 4),
    v = new THREE.Vector3(),
    g = new THREE.BufferGeometry();
  scene.updateMatrixWorld(true);
  const turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let k = 0; k < n; k += 1) {
    v.fromBufferAttribute(from.attributes.position, k)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(at, k * 3);
    v.fromBufferAttribute(from.attributes.normal, k)
      .applyMatrix3(turn)
      .normalize()
      .toArray(up, k * 3);
    for (let q = 0; q < 4; q += 1) tone[k * 4 + q] = Math.round(from.attributes.color.getComponent(k, q) * 65535);
  }
  g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
  g.setAttribute("color", new THREE.BufferAttribute(tone, 4, true));
  g.setIndex(from.index);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
};
const want = (key: string) => {
  if (shapes.has(key)) return;
  shapes.set(key, null);
  fetchShape(key).then(
    (g) => {
      shapes.set(key, g);
      sizes.set(key.slice(0, key.lastIndexOf("-")), g.boundingSphere?.radius ?? 1);
    },
    (e) => {
      console.warn("no placed model", key, String(e));
    },
  );
};
const beds = new Map<World, Bed>(),
  grid = new Map<number, Set<Post>>(),
  owners = new WeakMap<Post, Standing>(),
  marked = new WeakMap<Post, number>(),
  CELLS = 4,
  TURNS = 31,
  cellOf = (a: number, b: number) => (a + 32768) * 65536 + b + 32768;
const bedOf = (scene: THREE.Scene, world: World): Bed => {
  const had = beds.get(world);
  if (had) return had;
  const mesh = new THREE.BatchedMesh(START.pieces, START.vertices, START.indices, skin(world)),
    bed = { world, mesh, ids: new Map(), free: [] };
  Object.assign(mesh, {
    castShadow: true,
    receiveShadow: true,
    frustumCulled: false,
    perObjectFrustumCulled: false,
    sortObjects: false,
  });
  scene.add(mesh);
  beds.set(world, bed);
  return bed;
};
const shapeIn = (bed: Bed, key: string): number | null => {
  const had = bed.ids.get(key),
    g = shapes.get(key);
  if (had !== undefined) return had;
  if (!g?.index) return null;
  room(bed.mesh, g.attributes.position.count, g.index.count);
  const id = bed.mesh.addGeometry(g);
  bed.ids.set(key, id);
  return id;
};
const FIELD = 64,
  fields = new Map<number, Field>(),
  fieldAt = (x: number, y: number): Field => {
    const key = cellOf(Math.floor(x / FIELD), Math.floor(y / FIELD)),
      had = fields.get(key) ?? { rows: new Set(), ball: null };
    fields.set(key, had);
    return had;
  };
export const placed = (scene: THREE.Scene, land: Land, month: () => number) => {
  const heat = hearths(scene),
    warm: (Hearth & { away: number })[] = [],
    air = { month: 0, deep: -1 };
  const worn = (row: Row): Pick<Standing, "wears" | "keys"> => {
    const wears = dressed(row, KIND[row.model], air.month, air.deep),
      of = wears ?? row.model;
    return { wears, keys: { close: `${of}-close`, near: `${of}-near`, far: `${of}-far` } };
  };
  let shown = 0;
  const cells = ({ x, y, r }: Post): number[] => {
    const out: number[] = [];
    for (let a = Math.floor((x - r) / CELLS); a <= Math.floor((x + r) / CELLS); a += 1)
      for (let b = Math.floor((y - r) / CELLS); b <= Math.floor((y + r) / CELLS); b += 1) out.push(cellOf(a, b));
    return out;
  };
  const ungrid = (s: Standing): void => {
    if (!s.cache) return;
    for (const p of s.cache.posts) for (const c of cells(p)) grid.get(c)?.delete(p);
    s.cache = null;
  };
  const syncPosts = (s: Standing): void => {
    const box = s.shown ? (shapes.get(s.shown)?.boundingBox ?? null) : null,
      bounds = box ? { min: box.min, max: box.max, shape: s.shown } : null,
      key = postKey(s.row, s.wears, s.level, bounds, s.z),
      next = postsFor(s.cache, key, {
        row: s.row,
        model: s.wears ? KIND[s.wears] : null,
        base: s.z,
        bounds,
      });
    if (next === s.cache) return;
    ungrid(s);
    s.cache = next;
    for (const p of next.posts) {
      owners.set(p, s);
      for (const c of cells(p)) {
        const cell = grid.get(c) ?? new Set();
        cell.add(p);
        grid.set(c, cell);
      }
    }
  };
  const foot = ({ row }: Standing): number | null => {
    if (!land.settled(row.x, row.y)) return null;
    const ground = land.height(row.x, row.y);
    if (ground === null || !land.solid(row.x, row.y)) return ground;
    return roofHeight(row.x, row.y, row.world === SOLAR);
  };
  const drop = (id: string) => {
    const s = rows.get(id);
    if (!s) return;
    ungrid(s);
    if (s.instance >= 0) s.bed.mesh.deleteInstance(s.instance);
    if (s.extra) scene.remove(s.extra.all);
    s.field.rows.delete(s);
    rows.delete(id);
  };
  const put = (row: Row) => {
    if (!KIND[row.model]) {
      console.warn("no model named", row.model);
      return;
    }
    drop(row.id);
    const one: Standing = {
      row,
      ...worn(row),
      bed: bedOf(scene, row.world),
      instance: -1,
      z: null,
      cache: null,
      shown: "",
      level: null,
      extra: null,
      wide: Math.max(...spread(row.size)),
      field: fieldAt(row.x, row.y),
    };
    one.z = foot(one);
    syncPosts(one);
    rows.set(row.id, one);
  };
  const at = new THREE.Object3D();
  let stood = 0,
    turn = 0;
  const seen = sight<Field>(
    (f) => f.ball,
    (f, on) => {
      for (const s of f.rows) s.bed.mesh.setVisibleAt(s.instance, on && s.shown !== "");
    },
  );
  const loaded = (keys: Standing["keys"]): Level | null => LEVELS.find((l) => shapes.get(keys[l])) ?? null;
  const show = (x: number, y: number, lift = 0) => {
    const wave = uni.uWave.value.z,
      moving = wave > 0 && wave < 900,
      { thing: moved } = live.get();
    let changed = 0;
    const moon = month(),
      deep = Math.round(uni.uSeason.value.x * 20) / 20;
    if (moon !== air.month || deep !== air.deep) {
      Object.assign(air, { month: moon, deep });
      for (const s of rows.values()) {
        const look = worn(s.row);
        if (look.wears === s.wears) continue;
        Object.assign(s, look);
        syncPosts(s);
      }
    }
    warm.length = 0;
    turn = (turn + 1) % TURNS;
    let k = 0;
    for (const s of rows.values()) {
      const { row, bed, wears, keys } = s,
        away = Math.hypot(row.x - x, row.y - y, lift);
      k += 1;
      if (s.z === null && s.wears && (away < FARTHEST || k % TURNS === turn)) {
        const ground = foot(s);
        if (ground !== null) {
          s.z = ground;
          syncPosts(s);
        }
      }
      if (away >= FARTHEST && !s.shown && !s.extra) continue;
      const radius = (sizes.get(wears ?? row.model) ?? 2) * s.wide,
        level =
          wears && !Object.hasOwn(moved, row.id) && (moving || here(row, !!me.dream, past(row.x, row.y)))
            ? levelAt(away, radius)
            : null;
      let now: Level | null = null;
      if (level && s.z !== null) {
        want(keys[level]);
        now = shapes.get(keys[level]) ? level : loaded(keys);
      }
      const mark = now ? keys[now] : "",
        replaced = mark !== s.shown;
      if (s.level !== level || replaced) {
        s.level = level;
        s.shown = mark;
        syncPosts(s);
      }
      if (replaced) {
        changed += 1;
        const id = mark ? shapeIn(bed, mark) : null;
        if (id === null) {
          if (s.instance >= 0) bed.mesh.setVisibleAt(s.instance, false);
        } else {
          if (s.instance < 0) {
            if (bed.mesh.instanceCount >= bed.mesh.maxInstanceCount)
              bed.mesh.setInstanceCount(bed.mesh.maxInstanceCount * 2);
            s.instance = bed.mesh.addInstance(id);
            at.position.set(row.x, s.z ?? 0, -row.y);
            at.rotation.y = row.turn + Math.PI / 2;
            at.scale.set(...spread(row.size));
            at.updateMatrix();
            bed.mesh.setMatrixAt(s.instance, at.matrix);
            stood += 1;
            s.field.rows.add(s);
            (s.field.ball ??= new THREE.Sphere(at.position.clone(), radius)).union(
              new THREE.Sphere(at.position.clone(), radius),
            );
          }
          bed.mesh.setGeometryIdAt(s.instance, id);
          bed.mesh.setVisibleAt(s.instance, !seen.hidden(s.field));
        }
      }
      const { hearth } = KIND[wears ?? row.model];
      if (now && hearth && away < 60) {
        const [size] = spread(row.size),
          c = Math.cos(row.turn + Math.PI / 2),
          n = Math.sin(row.turn + Math.PI / 2);
        for (const [kind, u, up, v, k] of hearth)
          warm.push({
            heat: kind,
            x: row.x + (u * c + v * n) * size,
            y: (s.z ?? 0) + up * size,
            z: -row.y + (v * c - u * n) * size,
            size: k * size,
            away,
          });
      }
      if (row.model === "flame") {
        if (now && !s.extra) {
          s.extra = fire();
          s.extra.all.position.set(row.x, s.z ?? 0, -row.y);
          scene.add(s.extra.all);
        }
        if (s.extra) {
          s.extra.all.visible = !!now;
          s.extra.tend();
        }
      }
    }
    heat.show(
      warm.sort((a, b) => a.away - b.away),
      uni.uNight.value,
      uni.uSeason.value.x,
      uni.uT.value,
    );
    if (changed) shown += 1;
    for (const bed of beds.values())
      bed.mesh.visible = bed.ids.size > 0 && (bed.world === "both" || moving || (bed.world === SOLAR) === !!me.dream);
  };
  Promise.all([import("./rows.json"), import("./roofs.json")]).then(
    ([street, roofs]) => {
      for (const row of [...(street.default as Row[]), ...unfold(roofs.default)])
        if (row.model === LOANED) loan.push(row);
        else put(row);
    },
    (e) => {
      console.warn("no placed things", String(e));
    },
  );
  let sweep = 0;
  const posts = (x: number, y: number, wide: number): Post[] => {
    const out: Post[] = [],
      { thing } = live.get();
    sweep += 1;
    for (let a = Math.floor((x - wide) / CELLS); a <= Math.floor((x + wide) / CELLS); a += 1)
      for (let b = Math.floor((y - wide) / CELLS); b <= Math.floor((y + wide) / CELLS); b += 1) {
        const cell = grid.get(cellOf(a, b));
        if (!cell) continue;
        for (const p of cell) {
          if (marked.get(p) === sweep) continue;
          marked.set(p, sweep);
          const s = owners.get(p);
          if (!s || !s.wears || Object.hasOwn(thing, s.row.id)) continue;
          if (!here(s.row, !!me.dream, past(s.row.x, s.row.y))) continue;
          out.push(p);
        }
      }
    return out;
  };
  return {
    put,
    drop,
    show,
    posts,
    changed: () => shown,
    look: (eye: THREE.PerspectiveCamera | null, cast: Circle): void => {
      seen.step(fields.values(), eye, cast, stood);
    },
  };
};
