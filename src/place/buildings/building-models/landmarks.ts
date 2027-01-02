import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelOf } from "../../../base/asset-loading/binary.ts";
import { among, cityOf, SOLAR } from "../../../base/city-styles/city.ts";
import { type Crown, keepOut } from "../../../base/core/nearby-outlines.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { me, stands, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { drawnHigh } from "../../../base/drawing/screen-size-limits.ts";
import { dreamAt } from "../../../base/drawing/wave.ts";
import limits from "../../../base/idle-work/limits.json" with { type: "json" };
import { phone, spare, tablet } from "../../../base/quality/settings.ts";
import halls from "../../../life/public-transport/halls.json" with { type: "json" };
import { surface as planks } from "../../ground/bridges/bridge-decks.ts";
import { railOfFile, seated } from "../../ground/bridges/rails.ts";
import { raise } from "../../ground/bridges/raised-surfaces.ts";
import { laidAt } from "../../ground/city-blocks/paving-areas.ts";
import { climb } from "../../ground/house-steps/index.ts";
import { fileOf } from "../../ground/stone-paving/coursed-stone.ts";
import { boxOf, holds as inRing } from "../../sport/rinks/ice-sheets.ts";
import { fire } from "../../street/props/flames.ts";
import { quieten } from "../cyberpunk/quiet-zones.ts";
import { vapour } from "../landmarks/chimney-steam.ts";
import { clock } from "../landmarks/clock.ts";
import { solid } from "../landmarks/landmark-materials.ts";
import looks from "../landmarks/looks.json" with { type: "json" };
import { flock } from "../landmarks/merged-model.ts";
import { missing } from "../old-town/surviving-buildings.ts";
import { pierceMore } from "../passages/index.ts";
import { works } from "./artwork-credits.ts";
import { asks, levelAt, spare as mayGo, until, watch } from "./detail-levels.ts";
import { drawnShape } from "./instance-shapes.ts";
import { LEVELS, type Mark, marks, seenOn, WITHOUT } from "./landmark-marks.ts";
import { loadLevel, type Level as ModelLevel } from "./landmark-model.ts";
import { standsNow } from "./landmark-years.ts";
import type { Shape } from "./model-collision.ts";
import { firm } from "./solid-models.ts";

export type { Mark } from "./landmark-marks.ts";

type Level = ModelLevel;
interface Placed extends Mark {
  made: Partial<Record<Level, THREE.Object3D>>;
  asked: Set<Level>;
  watched: Map<Level, ReturnType<typeof watch>>;
  body: number;
}
const FINEST = LEVELS.map(([level]) => level);
const SHAPED = /^(art|statue|bust|fountain)/;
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
const LIGHT = phone ? 8 : 70,
  SLOWEST = 1;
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
  const list: Placed[] = (await marks()).map((m) => ({
      ...m,
      made: {},
      asked: new Set(),
      watched: new Map(),
      body: 0,
    })),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const held = new Map<Placed, { crown: Crown | null; by: Level | null }>();
  const crown = (mark: Placed, tag: Level, drawn: () => Shape | null): void => {
    const own = held.get(mark);
    if (!own?.crown || (own.by && FINEST.indexOf(own.by) <= FINEST.indexOf(tag))) return;
    const shape = drawn();
    if (!shape) return;
    own.by = tag;
    void own.crown(shape);
  };
  const load = async (mark: Placed, tag: Level) => {
    const { group: thing, meshes: ready } = await loadLevel(mark.file, tag);
    if (tag === "far") mark.body = middle(ready);
    thing.position.set(mark.x, mark.z, -mark.y);
    thing.rotation.y = mark.turn;
    thing.visible = false;
    crown(mark, tag, () => drawnShape(thing));
    scene.add(stands(thing));
    mark.made[tag] = thing;
  };
  const drop = (mark: Placed, tag: Level): void => {
    const thing = mark.made[tag];
    delete mark.made[tag];
    mark.asked.delete(tag);
    mark.watched.delete(tag);
    if (!thing) return;
    scene.remove(thing);
    thing.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.userData.casts as THREE.BufferGeometry | undefined)?.dispose();
    });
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
      const { flock: name } = mark;
      if (name) crown(mark, "far", () => herd?.shape(name) ?? null);
    }
  };
  const shape = async (mark: Placed): Promise<Shape | null> => {
    if (mark.flock) return herd?.shape(mark.flock) ?? null;
    const { scene: whole } = await modelOf(loader, `/models/${fileOf(mark.file, "far")}.glb`);
    whole.position.set(mark.x, mark.z, -mark.y);
    whole.rotation.y = mark.turn;
    return drawnShape(whole);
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
  let high = 0,
    levelsOf = new Map<Placed, typeof LEVELS>();
  const sized = (): void => {
    if (high === drawnHigh()) return;
    high = drawnHigh();
    levelsOf = new Map(
      list.map((mark) => [
        mark,
        seenOn(mark.mid ? LEVELS : WITHOUT, high, mark.file).filter(
          ([tag]) => tag === "mid" || (mark.levels?.includes(tag) ?? true),
        ),
      ]),
    );
  };
  const clocks = list.flatMap((mark) => {
    if (!mark.dial && mark.file !== "peace-tower") return [];
    const made = clock(mark, mark.dial);
    scene.add(made.all);
    return [{ mark, ...made }];
  });
  const many = list.filter((m) => m.flock);
  let busy = 0,
    flockAsked = false,
    since = performance.now();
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
    sized();
    const clock = performance.now(),
      dt = Math.min(SLOWEST, (clock - since) / 1000);
    since = clock;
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
        levels = levelsOf.get(mark) ?? WITHOUT,
        how = { mid: mark.mid, flock: mark.flock, fine, light: LIGHT };
      const dream = goneAt(mark),
        now =
          mark.own.some(hidden) ||
          dream > 0.98 ||
          (mark.outside && typeof me.indoors === "number" && Math.hypot(mark.mx - me.x, mark.my - me.y) < mark.r) ||
          !standsNow(mark) ||
          (!mark.only && !mark.part && missing?.(mark))
            ? -1
            : levelAt(levels, far, how);
      if (now >= 0) {
        const tag = asks(levels, now, how);
        const near = far < nearLimit,
          ahead = look(mark.mx, mark.my) - mark.r;
        const facing = (mark.mx - me.x) * dx + (mark.my - me.y) * dy > -mark.r;
        const horizon = me.lift > limits.cabinHeight ? levels.at(-1)![1] : horizonLimit;
        if (!mark.asked.has(tag) && (near || (spread && (ahead < aheadLimit || (facing && far < horizon))))) {
          wants.push({ mark, tag, rank: near ? far : nearLimit + ahead });
        }
      }
      const ready = (tag: Level) => {
          const thing = mark.made[tag];
          return thing !== undefined && through(thing);
        },
        has = ([tag]: [Level, number]) => ready(tag),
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
        const leaves = mark.watched.get(tag) ?? watch();
        mark.watched.set(tag, leaves);
        if (leaves(dt, me, far - until(levels, tag, how)) && !thing.visible && mayGo(levels, tag, ready))
          drop(mark, tag);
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
    const later = !m.only && !m.part && missing(m),
      stands = m.only ? () => goneAt(m) < 0.5 : later ? () => !past(m.mx, m.my) : () => standsNow(m);
    const { walls, through } = climb(m.file, m.walls ?? [], stands);
    held.set(m, { crown: walls.length ? keepOut(walls, stands) : null, by: null });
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
    raise(m.decks ?? [], seated(m.file, m.edges ?? []), {
      later,
      stands,
      alone: m.only !== undefined,
      rail: railOfFile(m.file),
    });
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
