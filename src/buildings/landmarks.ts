import { among, cityOf, SOLAR } from "../cities/city";
import { modelOf } from "../packed/binary";
import { laidAt } from "../city/laid";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { keepOut, type Outline } from "../core/around";
import { me, stands, uni } from "../core/core";
import { phone, spare, tablet } from "../detail/settings";
import { boxOf, holds as inRing } from "../rinks/ice";
import { clear, glass, glow, panes } from "../design/glass";
import { named } from "../design/panes";
import names from "../design/parts.json";
import { runs } from "../design/pieces";
import { oneCopy } from "../draw/onecopy";
import looks from "../parts/looks.json" with { type: "json" };
import { clock, type Dial } from "../parts/clock";
import { flock } from "../parts/flock";
import { glassy, solid } from "../parts/skin";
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
import { coursed, fileOf } from "../stone/coursed";
import { works } from "./works";
import { quieten } from "../neon/quiet";
import { world } from "../core/world";
import limits from "../visit/limits.json";

type Level = "close" | "near" | "mid" | "far";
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
  levels?: Level[] /** Has a lighter form between near and far. */;
  mid?: boolean;
  clear?: number;
  cities?: City[] /** Shops have their boards and awnings on its walls. */;
  shops?: boolean;
  flock?: string;
  fire?: [number, number];
  clears?: [number, number, number][] /** Where it keeps people out, when the map has no house there. */;
  walls?: Outline[] /** Trees of the map that neither the laser scan nor a photo shows any more. */;
  felled?: [number, number][] /** Who made it, for the credit line. */;
  by?: string /** Not drawn for whoever is inside the house: the hall has its own. */;
  outside?: boolean /** Floors to walk on, and the walls and rails that go with them. */;
  decks?: Raised[];
  edges?: number[] /** Spots of [x, y, metres] where no street furniture stands, such as in front of a door. */;
  free?: [
    number,
    number,
    number,
  ][] /** It stands in the place of this kind of street furniture: none within so many metres of it. */;
  instead?: [string, number] /** Ways through it that people walk, under a part of it that hangs in the air. */;
  through?: Through[] /** The only versions of the city it stands in. */;
  only?: State["style"][] /** Its clock, when it has one of our own. */;
  dial?: Dial /** Vents with white vapour: place on the map, height over the sea, size. */;
  vapour?: number[][];
}
interface Placed extends Mark {
  made: Partial<Record<Level, THREE.Object3D>>;
  asked: Set<Level> /** Half of the far model's corners lie below this height over its foot. */;
  body: number;
}
type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
/** Triangles of one piece. tools/places.ts lays the models out so that such a piece stands together, and one behind his back is not drawn. */
const MOST = 16_000;
/** Works that our own model of the real thing replaces. */
const SHAPED = /^(art|statue|bust|fountain)/;
const LEVELS: [Level, number][] = [
    ["close", 45],
    ["near", 130],
    ["mid", 260],
    ["far", 12000],
  ],
  WITHOUT: typeof LEVELS = [LEVELS[0], ["near", 260], LEVELS[3]];
const surface: Record<string, Partial<THREE.MeshStandardMaterialParameters>> = {
  gold: { roughness: 0.3, metalness: 0.9 },
  copper_green: { roughness: 0.7 },
  copper_brown: { roughness: 0.6 },
  iron: { roughness: 0.6, metalness: 0.4 },
  room: { roughness: 1 },
};
const special: Record<string, () => THREE.MeshStandardMaterial> = {
  glass_window: glass,
  glass_clear: clear,
  glow,
  parts_solid: solid,
  parts_glass: glassy,
  sandstone_coursed: coursed,
};
/** One part as pieces of at most MOST triangles, so that no single frame has to send a whole building to the graphics card. */
const pieces = ({ geometry: g, matrixWorld }: Part, material: THREE.Material): (() => THREE.Mesh)[] =>
  runs(g.index?.array ?? Uint32Array.from({ length: g.attributes.position.count }, (_, k) => k), MOST).map(
    ({ from, to, low, high }) =>
      () => {
        const own = new THREE.BufferGeometry(),
          shared = new Map<THREE.InterleavedBuffer, THREE.InterleavedBuffer>(),
          list = (g.index?.array ?? Uint32Array.from({ length: to }, (_, k) => k)).slice(from, to);
        for (const [name, a] of Object.entries(g.attributes)) {
          if (a instanceof THREE.InterleavedBufferAttribute) {
            const { array, stride } = a.data,
              part =
                shared.get(a.data) ?? new THREE.InterleavedBuffer(array.subarray(low * stride, high * stride), stride);
            shared.set(a.data, part);
            own.setAttribute(name, new THREE.InterleavedBufferAttribute(part, a.itemSize, a.offset, a.normalized));
          } else
            own.setAttribute(
              name,
              new THREE.BufferAttribute(
                a.array.subarray(low * a.itemSize, high * a.itemSize),
                a.itemSize,
                a.normalized,
              ),
            );
        }
        const mine = high - low < 65536 ? new Uint16Array(list.length) : new Uint32Array(list.length);
        list.forEach((at, k) => {
          mine[k] = at - low;
        });
        own.setIndex(new THREE.BufferAttribute(mine, 1));
        own.computeBoundingSphere();
        const m = new THREE.Mesh(oneCopy(own), material);
        m.applyMatrix4(matrixWorld);
        m.castShadow = m.receiveShadow = !material.transparent;
        return m;
      },
  );
/** How much of the solarpunk city stands at a place, 0 to 1, as dreamAt in the shaders says it. */
const dreamAt = (x: number, y: number) => {
  const { x: a, y: b, z: r, w: on } = uni.uWave.value,
    w = THREE.MathUtils.smoothstep(r - Math.hypot(x - a, y - b), 0, 45);
  return on > 0.5 ? w : 1 - w;
};
/** The block keeps the walls of a building whose model stands in only one city: it shows them in the other one. */
const both = ({ cities }: Pick<Mark, "cities">) => !cities || cities.length === 2;
/** How much of a model is gone here, 0 to 1. */
const goneAt = (mark: Mark): number => {
  const { only } = mark,
    { style } = world.get();
  if (!only) return both(mark) ? 0 : dreamAt(mark.mx, mark.my);
  return among(only, style) && cityOf(style).streets !== SOLAR
    ? 0
    : only.includes(SOLAR)
      ? 1 - dreamAt(mark.mx, mark.my)
      : 1;
};
/** An old landmark is one of many: its fine model shows only close by, its far one is part of the flock. */
/** With low detail the lighter form of tools/middle.ts takes over from here; otherwise the fine one stays for as long as before. */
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
/** A large model is cut up over several frames: after so many milliseconds of work the page draws first. */
const BITE = 5,
  rest = () =>
    new Promise<void>((go) => {
      setTimeout(go);
    });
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
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    made = new Map<string, THREE.Material>();
  const dress = (material: THREE.Material, flat: boolean) => {
    const key = `${material.name}${flat ? " flat" : ""}`,
      old = made.get(key);
    if (old) return old;
    const m = special[material.name]?.() ?? (material as THREE.MeshStandardMaterial);
    m.vertexColors = !/^glass/.test(material.name);
    if (material === m && !m.transparent) m.defines = { ...m.defines, SOLID: "" };
    m.side = THREE.DoubleSide;
    Object.assign(m, surface[material.name] ?? (material === m ? { roughness: 0.85 } : {}));
    m.flatShading = flat;
    made.set(key, m);
    return m;
  };
  const load = async (mark: Placed, tag: Level) => {
    const { scene: whole } = await modelOf(loader, `/models/${fileOf(mark.file, tag)}.glb`),
      thing = new THREE.Group(),
      parts: Part[] = [];
    whole.updateMatrixWorld(true);
    whole.traverse((o) => {
      if (o instanceof THREE.Mesh) parts.push(o);
    });
    const right = named(
      parts.map(({ material: { name, color } }) => ({ name, white: color.r + color.g + color.b === 3 })),
      (names as Record<string, string[]>)[mark.file] ?? [],
    );
    const ready: THREE.Mesh[] = [];
    let since = performance.now();
    for (const [k, o] of parts.entries()) {
      if (tag === "far") o.geometry.deleteAttribute("normal");
      const flat = !(o.geometry as THREE.BufferGeometry).attributes.normal;
      if (o.material.name !== right[k]) {
        o.material = o.material.clone();
        o.material.name = right[k];
      }
      if (/^glass/.test(right[k])) panes(o);
      for (const cut of pieces(o, dress(o.material, flat))) {
        ready.push(cut());
        if (performance.now() - since > BITE) {
          await rest();
          since = performance.now();
        }
      }
    }
    if (tag === "far") mark.body = middle(ready);
    thing.position.set(mark.x, mark.z, -mark.y);
    thing.rotation.y = mark.turn;
    thing.visible = false;
    scene.add(stands(thing));
    thing.add(...ready);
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
  /** Its far form in the city, for the rays: the drawn one gives its numbers away to the graphics card. */
  const shape = async (mark: Placed): Promise<Shape | null> => {
    if (mark.flock) return herd?.shape(mark.flock) ?? null;
    const { scene: whole } = await modelOf(loader, `/models/${mark.file}-far.glb`),
      parts: Part[] = [];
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
      f = fire({ size, foot: 0, ground: 0.12 - up, steams: false });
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
    // what is not to be seen holds nobody off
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
  /** Whether a piece of street furniture has to go here, because one of these models stands there or stands for it. */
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
    /** What stands there now of a model, in the form that is drawn. */ shown: (
      file: string,
    ): THREE.Object3D | null => {
      const mark = list.find((m) => m.file === file);
      return mark ? (LEVELS.map(([tag]) => mark.made[tag]).find((o) => o?.visible) ?? null) : null;
    },
    firm: firm(list, shape, (mark) => goneAt(mark) < 0.5 && LEVELS.some(([tag]) => mark.made[tag]?.visible)),
  };
};
