import { among, cityOf, SOLAR } from "../cities/city";
import { modelOf } from "../packed/binary";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { laidAt } from "../city/laid";
import * as THREE from "three";
import { keepOut, type Outline } from "../core/around";
import { me, stands, uni } from "../core/core";
import { phone, spare, tablet } from "../detail/settings";
import { boxOf, holds as inRing } from "../rinks/ice";
import { dreamAt } from "../draw/wave.ts";
import looks from "../parts/looks.json" with { type: "json" };
import { clock, type Dial } from "../parts/clock";
import { flock } from "../parts/flock";
import { solid } from "../parts/skin";
import { vapour } from "../parts/vapour";
import { fire } from "../placed/fire";
import { missing } from "../old/stock";
import { past } from "../core/past";
import { surface as planks } from "../bridge/decks";
import { firm } from "./firm";
import { type Shape, shapeOf } from "./modelled";
import { raise, type Raised } from "../bridge/raised";
import { climb } from "../steps";
import { pierceMore } from "../through";
import type { Through } from "../through/open";
import halls from "../transit/halls.json" with { type: "json" };
import type { State } from "../core/state";
import { fileOf } from "../stone/coursed";
import { loadLevel, type Level as ModelLevel } from "./landmark-model";
import { works } from "./works";
import { quieten } from "../neon/quiet";
import { world } from "../core/world";
import limits from "../visit/limits.json";

type Level = ModelLevel;
type City = "today" | "solarpunk";
export interface Mark {
  name: string;
  file: string;
  x: number;
  y: number;
  z: number;
  turn: number;
  own: number[];
  r: number;
  mx: number;
  my: number;
  levels?: Level[];
  mid?: boolean;
  clear?: number;
  cities?: City[];
  shops?: boolean;
  flock?: string;
  fire?: [number, number];
  clears?: [number, number, number][];
  walls?: Outline[];
  felled?: [number, number][];
  by?: string;
  outside?: boolean;
  decks?: Raised[];
  edges?: number[];
  free?: [number, number, number][];
  instead?: [string, number];
  through?: Through[];
  only?: State["style"][];
  dial?: Dial;
  vapour?: number[][];
}
interface Placed extends Mark {
  made: Partial<Record<Level, THREE.Object3D>>;
  asked: Set<Level>;
  body: number;
}
const SHAPED = /^(art|statue|bust|fountain)/;
const LEVELS: [Level, number][] = [
    ["close", 45],
    ["near", 130],
    ["mid", 700],
    ["far", 12000],
  ],
  WITHOUT: typeof LEVELS = [LEVELS[0], ["near", 260], LEVELS[3]];
const both = ({ cities }: Pick<Mark, "cities">) => !cities || cities.length === 2;
const goneAt = (mark: Mark): number => {
  const { only } = mark,
    { style } = world.get();
  if (!only) return both(mark) ? 0 : dreamAt(uni.uWave.value, mark.mx, mark.my);
  return among(only, style) && cityOf(style).streets !== SOLAR
    ? 0
    : only.includes(SOLAR)
      ? 1 - dreamAt(uni.uWave.value, mark.mx, mark.my)
      : 1;
};
const LIGHT = phone ? 8 : 70;
const reach = (mark: Mark, to: number) => (mark.flock ? Math.min(to, 190) : to);
const middle = (parts: THREE.Mesh[]): number => {
  const at = new THREE.Vector3(),
    all = parts
      .flatMap((m) => {
        const p = m.geometry.attributes.position;
        return Array.from({ length: p.count }, (_, k) => at.fromBufferAttribute(p, k).applyMatrix4(m.matrix).y);
      })
      .sort((a, b) => a - b);
  return all[all.length >> 1] ?? 0;
};
const through = (thing: THREE.Object3D) => thing.children.every((o) => o.layers.isEnabled(0));
export const landmarks = async (scene: THREE.Scene) => {
  const list: Placed[] = (
      await Promise.all(
        ["index.json", `kit/parts-${looks.version}.json`].map((f) =>
          fetch(`/models/${f}`).then((r) => (r.ok ? r.json() : [])),
        ),
      )
    )
      .flat()
      .map((m: Mark) => ({ ...m, made: {}, asked: new Set(), body: 0 })),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = async (mark: Placed, tag: Level) => {
    const { group: thing, meshes: ready } = await loadLevel(mark.file, tag);
    if (tag === "far") mark.body = middle(ready);
    thing.position.set(mark.x, mark.z, -mark.y);
    thing.rotation.y = mark.turn;
    thing.visible = false;
    scene.add(stands(thing));
    mark.made[tag] = thing;
  };
  let herd: ReturnType<typeof flock> | null = null;
  const gather = async (marks: Placed[]) => {
    const { scene: whole } = await modelOf(loader, `/models/kit/parts${looks.version}-flock.glb`),
      m = solid();
    m.flatShading = true;
    herd = flock(whole, m);
    scene.add(herd.mesh);
    for (const mark of marks) {
      const stand = new THREE.Group();
      stand.visible = false;
      mark.made.far = stand;
    }
  };
  const shape = async (mark: Placed): Promise<Shape | null> => {
    if (mark.flock) return herd?.shape(mark.flock) ?? null;
    const { scene: whole } = await modelOf(loader, `/models/${fileOf(mark.file, "far")}.glb`),
      parts: THREE.Mesh[] = [];
    whole.position.set(mark.x, mark.z, -mark.y);
    whole.rotation.y = mark.turn;
    whole.updateMatrixWorld(true);
    whole.traverse((o) => {
      if (o instanceof THREE.Mesh) parts.push(o);
    });
    return shapeOf(
      parts.map(({ geometry: { index, attributes }, matrixWorld }) => ({
        position: attributes.position as THREE.BufferAttribute,
        index: index?.array ?? Uint32Array.from({ length: attributes.position.count }, (_, k) => k),
        matrix: matrixWorld,
      })),
    );
  };
  const fires = list.flatMap((mark) => {
    if (!mark.fire) return [];
    const [up, size] = mark.fire,
      f = fire({ size, foot: 0, steams: false });
    f.all.position.set(mark.x, mark.z + up, -mark.y);
    f.all.visible = false;
    scene.add(f.all);
    return [{ mark, ...f }];
  });
  const clouds = list.flatMap((mark) => {
    if (!mark.vapour) return [];
    const all = vapour(mark.vapour);
    scene.add(all);
    return [{ mark, all }];
  });
  const floors = list.flatMap((mark) =>
    (mark.decks ?? []).flatMap(({ v, t }) => {
      if (!v || !t) return [];
      const all = planks(v, t);
      scene.add(all);
      return [{ mark, all }];
    }),
  );
  const levelsOf = new Map(
    list.map((mark) => [
      mark,
      (mark.mid ? LEVELS : WITHOUT).filter(([tag]) => tag === "mid" || (mark.levels?.includes(tag) ?? true)),
    ]),
  );
  const clocks = list.flatMap((mark) => {
    if (!mark.dial && mark.file !== "peace-tower") return [];
    const made = clock(mark, mark.dial);
    scene.add(made.all);
    return [{ mark, ...made }];
  });
  const many = list.filter((m) => m.flock);
  let busy = 0,
    flockAsked = false;
  const request = (mark: Placed, tag: Level): void => {
    mark.asked.add(tag);
    if (tag === "far" && mark.flock && flockAsked) return;
    if (tag === "far" && mark.flock) flockAsked = true;
    busy += 1;
    const gets = tag === "far" && mark.flock ? gather(many) : load(mark, tag);
    gets
      .catch((e) => {
        console.warn("no model", mark.file, tag, String(e));
      })
      .finally(() => {
        busy -= 1;
      });
  };
  const show = (
    hidden: (own: number) => boolean,
    missing: ((mark: Mark) => boolean) | undefined,
    { fine, spread, look }: { fine: boolean; spread: boolean; look: (x: number, y: number) => number },
  ) => {
    const wants: { mark: Placed; tag: Level; rank: number }[] = [];
    const dx = Math.cos(me.look),
      dy = Math.sin(me.look);

    const nearLimit = spare ? tablet.landmarkNear : limits.landmarkNear,
      aheadLimit = spare ? tablet.landmarkAhead : limits.landmarkAhead,
      horizonLimit = spare ? tablet.landmarkHorizon : limits.landmarkHorizon,
      reqLimit = spare ? tablet.landmarkRequests : limits.landmarkRequests;
    for (const mark of list) {
      const far = Math.hypot(
          Math.max(0, Math.hypot(mark.mx - me.x, mark.my - me.y) - mark.r),
          Math.max(0, uni.uMe.value.z - mark.z - mark.body),
        ),
        levels = levelsOf.get(mark) ?? WITHOUT;
      const dream = goneAt(mark),
        now =
          mark.own.some(hidden) ||
          dream > 0.98 ||
          (mark.outside && typeof me.indoors === "number" && Math.hypot(mark.mx - me.x, mark.my - me.y) < mark.r) ||
          (!mark.only && missing?.(mark))
            ? -1
            : levels.findIndex(
                ([tag, to]) => far < reach(mark, mark.mid && tag === "near" ? (fine ? 260 : LIGHT) : to),
              );
      if (now >= 0) {
        const [tag] = levels[levels[now][0] === "close" && levels.length > 1 && !fine ? now + 1 : now];
        const near = far < nearLimit,
          ahead = look(mark.mx, mark.my) - mark.r;
        const facing = (mark.mx - me.x) * dx + (mark.my - me.y) * dy > -mark.r;
        const horizon = me.lift > limits.cabinHeight ? levels.at(-1)![1] : horizonLimit;
        if (!mark.asked.has(tag) && (near || (spread && (ahead < aheadLimit || (facing && far < horizon))))) {
          wants.push({ mark, tag, rank: near ? far : nearLimit + ahead });
        }
      }
      const has = ([tag]: [Level, number]) => {
          const thing = mark.made[tag];
          return thing !== undefined && through(thing);
        },
        best = now < 0 ? undefined : (levels.slice(now).find(has) ?? levels.slice(0, now).findLast(has));
      for (const [tag] of LEVELS) {
        const thing = mark.made[tag];
        if (!thing) continue;
        thing.visible = tag === best?.[0];
        if (thing.visible && thing.scale.y !== 1 - dream) {
          thing.scale.y = 1 - dream;
          thing.updateMatrix();
          thing.updateMatrixWorld(true);
        }
      }
    }
    for (const { mark, tag, rank } of wants.sort((a, b) => a.rank - b.rank)) {
      if (busy >= reqLimit && rank >= nearLimit) break;
      if (busy >= reqLimit * 2) break;
      request(mark, tag);
    }
    for (const { mark, all, tend } of fires) {
      all.visible =
        Math.hypot(mark.mx - me.x, mark.my - me.y) < 1500 && LEVELS.some(([tag]) => mark.made[tag]?.visible);
      if (all.visible) tend();
    }
    for (const { mark, all } of [...clouds, ...floors]) all.visible = LEVELS.some(([tag]) => mark.made[tag]?.visible);
    for (const { mark, all, tend } of clocks) {
      all.visible =
        Math.hypot(mark.mx - me.x, mark.my - me.y) < 3000 && LEVELS.some(([tag]) => mark.made[tag]?.visible);
      if (all.visible) tend(world.get().hour);
    }
    herd?.show(list.flatMap((m) => (m.flock && m.made.far?.visible ? [m.flock] : [])));
  };
  const ways: Parameters<typeof pierceMore>[0] = [];
  for (const m of list) {
    const later = !m.only && missing(m),
      stands = m.only ? () => goneAt(m) < 0.5 : later ? () => !past(m.mx, m.my) : () => true;
    const { walls, through } = climb(m.file, m.walls ?? [], stands);
    keepOut(walls, stands);
    ways.push(...through);
    if (m.name)
      works.push({
        name: m.name,
        by: m.file.endsWith("-welcome") ? undefined : m.by,
        x: m.mx,
        y: m.my,
        r: m.r,
        stands,
      });
    raise(m.decks ?? [], m.edges ?? [], { later, stands, alone: m.only !== undefined });
  }
  pierceMore([...ways, ...list.flatMap((m) => m.through ?? [])]);
  quieten(list);
  const rings = list.flatMap((m) => (m.only?.some((id) => cityOf(id).year !== null) ? [] : (m.walls ?? []))),
    boxes = rings.map((r) => [...boxOf(r), r] as const),
    felled = list.flatMap((m) => m.felled ?? []),
    within = (x: number, y: number) =>
      boxes.some(([x0, y0, x1, y1, r]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && inRing(r, x, y)),
    bare = [
      ...list.flatMap((m): [number, number, number][] => (m.clear ? [[m.x, m.y, m.clear]] : [])),
      ...list.flatMap((m) => m.clears ?? []),
    ],
    thin = (trees: Float32Array, sort: Float32Array): [Float32Array, Float32Array] => {
      const free = sort.map((_, k) =>
        Number(
          !within(trees[k * 6], trees[k * 6 + 1]) &&
            !felled.some(([x, y]) => Math.hypot(x - trees[k * 6], y - trees[k * 6 + 1]) < 1) &&
            bare.every(([x, y, r]) => Math.hypot(x - trees[k * 6], y - trees[k * 6 + 1]) > r),
        ),
      );
      return free.every(Boolean)
        ? [trees, sort]
        : [trees.filter((_, k) => free[Math.floor(k / 6)]), sort.filter((_, k) => free[k])];
    };
  const swept = list.flatMap((m) => m.free ?? []),
    instead = list.flatMap((m) => (m.instead ? [{ what: m.instead[0], x: m.mx, y: m.my, r: m.instead[1] + m.r }] : []));
  const holds = (x: number, y: number, what: string) =>
    !!laidAt(x, y, world.get().style) ||
    swept.some(([a, b, r]) => Math.hypot(a - x, b - y) < r) ||
    instead.some((m) => what === m.what && Math.hypot(m.x - x, m.y - y) < m.r) ||
    (SHAPED.test(what) && shaped(x, y));
  const shaped = (x: number, y: number) =>
    within(x, y) ||
    list.some(
      (m) =>
        (m.clear && Math.hypot(m.x - x, m.y - y) < m.clear) ||
        m.clears?.some(([a, b, r]) => Math.hypot(a - x, b - y) < r),
    );
  return {
    thin,
    holds,
    bare: new Set(list.filter((m) => !m.shops).flatMap((m) => m.own)),
    own: new Set([...list.filter(both).flatMap((m) => m.own), ...halls]),
    today: new Set(list.filter((m) => !both(m)).flatMap((m) => m.own)),
    list,
    show,
    shown: (file: string): THREE.Object3D | null => {
      const mark = list.find((m) => m.file === file);
      return mark ? (LEVELS.map(([tag]) => mark.made[tag]).find((o) => o?.visible) ?? null) : null;
    },
    firm: firm(list, shape, (mark) => goneAt(mark) < 0.5 && LEVELS.some(([tag]) => mark.made[tag]?.visible)),
  };
};
