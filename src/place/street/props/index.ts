import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelOf } from "../../../base/asset-loading/binary.ts";
import { SOLAR } from "../../../base/city-styles/city.ts";
import { type Placing, reachOf } from "../../../base/core/hull-slicing.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { type Outlined, outlined } from "../../../base/core/outline-collision.ts";
import { outliner } from "../../../base/core/outline-worker-budget.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { roofHeight } from "../../../base/design/roof-meshes.ts";
import drawn from "../../../base/drawing/screen-size-limits.json" with { type: "json" };
import { drawnHigh, shareOf } from "../../../base/drawing/screen-size-limits.ts";
import { live } from "../../../interface/app/live-city-updates.ts";
import { type Circle, sight } from "../../ground/city-blocks/visibility-culling.ts";
import { maskOf } from "./event-paint.ts";
import { type Hearth, hearths } from "./fire-sources.ts";
import { fire } from "./flames.ts";
import { addSlot, type Bed, bedOf, outlineOf, setSlot, want } from "./instance-batches.ts";
import { LOANED, loan } from "./loaned-props.ts";
import { skin } from "./prop-material.ts";
import {
  dressed,
  FARTHEST,
  here,
  LEVELS,
  type Level,
  levelAt,
  type Row,
  spread,
  unfold,
  type World,
} from "./prop-rows.ts";
import models from "./prop-schema.json" with { type: "json" };
import type { Model } from "./prop-schema.ts";
import { LOOKS } from "./surface-looks.ts";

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
  firm: Outlined | null;
  shown: string;
  extra: ReturnType<typeof fire> | null;
  keys: Record<Level, string>;
  wide: number;
  field: Field;
}
interface Field {
  rows: Set<Standing>;
  ball: THREE.Sphere | null;
}
const AS_MADE: Placing = { out: 0, side: 0, up: 0, turn: 0, size: 1 };
const KIND = models as unknown as Record<string, Model>,
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  pending = new Map<string, readonly Bed[]>(),
  sizes = new Map<string, number>(),
  rows = new Map<string, Standing>();
const fetchShape = async (key: string) => {
  const { scene } = await modelOf(loader, `/models/kit/placed-${key}.glb`),
    mesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh,
    from = mesh.geometry,
    n = from.attributes.position.count,
    at = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    tone = new Uint16Array(n * 4),
    tint = new Float32Array(n * 2),
    model = key.slice(0, key.lastIndexOf("-")),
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
    const color = from.attributes.color;
    for (let q = 0; q < 4; q += 1) tone[k * 4 + q] = Math.round(color.getComponent(k, q) * 65535);
    if (KIND[model]?.unlit && Math.round(tone[k * 4 + 3] / 6553.5) === LOOKS.glow)
      tone[k * 4 + 3] = LOOKS.canvas * 6553.5;
    const [part, shade] = maskOf(model, color.getX(k), color.getY(k), Math.round(color.getW(k) * 10));
    tint[k * 2] = part;
    tint[k * 2 + 1] = shade;
  }
  g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
  g.setAttribute("eventTint", new THREE.BufferAttribute(tint, 2));
  g.setAttribute("color", new THREE.BufferAttribute(tone, 4, true));
  g.setIndex(from.index);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  if (![...beds.values()].some((bed) => bed.ids.has(key))) sizes.set(model, g.boundingSphere?.radius ?? 1);
  return g;
};
const beds = new Map<World, Bed>(),
  firm = outlined(),
  TURNS = 31,
  SOON = 24,
  cellOf = (a: number, b: number) => (a + 32768) * 65536 + b + 32768;
const bedAt = (scene: THREE.Scene, world: World): Bed => {
  const had = beds.get(world);
  if (had) return had;
  const bed = bedOf(scene, world, skin(world));
  beds.set(world, bed);
  return bed;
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
  const firmed = outliner(),
    bounds = new THREE.Box3();
  const loosens = (s: Standing): void => {
    if (s.firm) firm.drop(s.firm);
    s.firm = null;
  };
  const firms = (s: Standing): void => {
    loosens(s);
    const { row, shown: key, z, bed } = s,
      id = bed.ids.get(key),
      size = spread(row.size),
      [wide, tall, deep] = size;
    if (id === undefined || z === null || !bed.mesh.getBoundingBoxAt(id, bounds)) return;
    const reach = reachOf(bounds, size);
    if (!reach) return;
    s.firm = {
      x: row.x,
      y: row.y,
      turn: row.turn,
      base: z,
      wide,
      deep,
      tall,
      reach,
      hulls: () => firmed.hulls(key, tall, () => [[outlineOf(bed.mesh, id), AS_MADE]]),
      live: () => !Object.hasOwn(live.get().thing, row.id) && here(row, !!me.dream, past(row.x, row.y)),
    };
    firm.add(s.firm);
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
    loosens(s);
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
      bed: bedAt(scene, row.world),
      instance: -1,
      z: null,
      firm: null,
      shown: "",
      extra: null,
      wide: Math.max(...spread(row.size)),
      field: fieldAt(row.x, row.y),
    };
    one.z = foot(one);
    firms(one);
    rows.set(row.id, one);
  };
  const at = new THREE.Object3D(),
    paint = new THREE.Vector4(1, 1, 1, 1);
  let stood = 0,
    turn = 0;
  const seen = sight<Field>(
    (f) => f.ball,
    (f, on) => {
      for (const s of f.rows) s.bed.mesh.setVisibleAt(s.instance, on && s.shown !== "");
    },
  );
  const show = (x: number, y: number, lift = 0) => {
    const share = shareOf(drawn.placed, drawnHigh());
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
        firms(s);
      }
    }
    firmed.step();
    if (turn === 0) firm.asks(x, y, SOON);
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
          firms(s);
        }
      }
      if (away >= FARTHEST && !s.shown && !s.extra) continue;
      const radius = (sizes.get(wears ?? row.model) ?? 2) * s.wide,
        level =
          wears && !Object.hasOwn(moved, row.id) && (moving || here(row, !!me.dream, past(row.x, row.y)))
            ? levelAt(away, radius, share)
            : null;
      let now: Level | null = null;
      if (level && s.z !== null) {
        const key = keys[level];
        if (bed.ids.has(key)) now = level;
        else {
          want(pending, bed, key, fetchShape)?.catch((e) => {
            console.warn("no placed model", key, String(e));
          });
          now = LEVELS.find((l) => bed.ids.has(keys[l])) ?? null;
        }
      }
      const mark = now ? keys[now] : "",
        replaced = mark !== s.shown;
      if (replaced) {
        const id = bed.ids.get(mark);
        s.shown = mark;
        firms(s);
        changed += 1;
        if (id === undefined) {
          if (s.instance >= 0) bed.mesh.setVisibleAt(s.instance, false);
        } else {
          if (s.instance < 0) {
            at.position.set(row.x, s.z ?? 0, -row.y);
            at.rotation.y = row.turn + Math.PI / 2;
            at.scale.set(...spread(row.size));
            at.updateMatrix();
            s.instance = addSlot(bed, id, at.matrix);
            bed.mesh.setColorAt(s.instance, paint.setW(1 + (row.paint ?? 0)));
            stood += 1;
            s.field.rows.add(s);
            (s.field.ball ??= new THREE.Sphere(at.position.clone(), radius)).union(
              new THREE.Sphere(at.position.clone(), radius),
            );
          } else setSlot(bed, s.instance, id);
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
  Promise.all([import("./prop-rows.json"), import("./bake-roof-props.json")]).then(
    ([street, roofs]) => {
      for (const row of [...(street.default as Row[]), ...unfold(roofs.default)])
        if (row.model === LOANED) loan.push(row);
        else put(row);
    },
    (e) => {
      console.warn("no placed things", String(e));
    },
  );
  return {
    put,
    drop,
    show,
    posts: firm.posts,
    changed: () => shown,
    look: (eye: THREE.PerspectiveCamera | null, cast: Circle): void => {
      seen.step(fields.values(), eye, cast, stood);
    },
  };
};
