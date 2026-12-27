import * as THREE from "three";
import { appear, type Held } from "../draw/batch";
import { CELL, me, name, sentAt, upload } from "../core/core";
import type { Phase } from "../page/curtain";
import { CROWD, eager, edge, haste, MOST, NEAR, order, paced, PHOTO, ring, slow, stalled, stuck } from "./arrival";
import { type Circle, sightOf } from "./sight";
import type { State } from "../houses/state";
import { builder, depthOf, type Job, jobs, type Program, type Shown } from "./shaders";

const HIDDEN = 30,
  WARM = 31,
  SLICE = 4,
  BRISK = 8,
  FULL = 40,
  LINKS = 3,
  FEW = 8,
  ALL = 256;
interface Known {
  programs?: Map<string, Program>;
  currentProgram?: Program;
  uniforms?: Record<string, { value: unknown }>;
  __version?: number;
}
interface Block {
  i: number;
  j: number;
  group: THREE.Object3D;
  held: Held[];
  haveAir: { value: number };
  fine: number;
  roof?: unknown;
  gone?: boolean;
  plain?: boolean;
}
interface Arrival {
  root: THREE.Object3D;
  list: Shown[];
  since: number;
  stage: "new" | "compiling" | "sending" | "ready";
  work: Job[];
  built: number;
  rank: number;
  far: number;
  warm: boolean;
  block?: Block;
}
const drawable = (o: THREE.Object3D): o is Shown => "material" in o && Boolean(o.material);
const materials = (o: Shown) => [o.material, o.customDepthMaterial ?? []].flat();
const empty = (o: Shown) => o instanceof THREE.BatchedMesh && !o.geometry.getAttribute("position");
const weight = (o: Shown) => {
  const g = o.geometry as THREE.BufferGeometry;
  let sum = g.index?.array.byteLength ?? 0;
  for (const a of new Set(Object.values(g.attributes).map((it) => ("data" in it ? it.data : it).array)))
    sum += a.byteLength;
  return sum;
};
const within = (o: THREE.Object3D, scene: THREE.Scene) => {
  let p: THREE.Object3D | null = o;
  while (p && p !== scene) p = p.parent;
  return p === scene;
};

/** What a piece waits for by itself. For the rest, plants and houses, the loading screen counts and waits on its own. */
const ALONE: ReadonlySet<string> = new Set(["compiling", "sending", "partners", "roofs", "batches"]);
export const gate = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  hurry: boolean,
  phase: () => Phase,
) => {
  const waiting: Arrival[] = [],
    known = new WeakSet<THREE.Object3D>(),
    sent = new WeakSet<THREE.Texture>(),
    drawn = new Set<string>(),
    up = new Map<string, Block>(),
    unseen = new WeakSet<Held>(),
    view = new THREE.Vector4(),
    centre = new THREE.Vector3();
  const facts = (what: object) => renderer.properties.get(what) as Known;
  let opened: number | null = null,
    pace = eager,
    tide = 0,
    tiny: THREE.LightShadow["map"] = null,
    sun: THREE.DirectionalLight | null = null;
  const whole = new Set<THREE.Object3D>(),
    shaders = builder(renderer, scene, camera);
  let links = LINKS,
    moved = 0,
    resumed = 0,
    kinds = 1,
    hasty = false,
    planted = false,
    homes: (i: number, j: number) => State = () => "none";
  const admit = (root: THREE.Object3D) => {
    const list: Shown[] = [];
    root.traverse((o) => {
      if ("isLight" in o) {
        o.layers.enable(WARM);
        if (o instanceof THREE.DirectionalLight && o.castShadow) sun = o;
      }
      if (!drawable(o)) o.addEventListener("childadded", added);
      else if (!known.has(o)) {
        known.add(o);
        o.layers.set(HIDDEN);
        list.push(o);
        if (o instanceof THREE.BatchedMesh && !materials(o).some((m) => m.transparent))
          o.perObjectFrustumCulled = o.sortObjects = false;
      }
    });
    if (list.length)
      waiting.push({
        root,
        list,
        since: performance.now(),
        stage: "new",
        work: [],
        built: 0,
        rank: 0,
        far: 0,
        warm: false,
      });
  };
  const added = ({ child }: { child: THREE.Object3D }) => admit(child);
  scene.addEventListener("childadded", added);
  const distance = ({ list: [o], block }: Arrival) => {
    if (block) return order((block.i + 0.5) * CELL - me.x, (block.j + 0.5) * CELL - me.y, me.look);
    const g = o.geometry as THREE.BufferGeometry | undefined;
    if (!g?.boundingSphere || "isBatchedMesh" in o) return 0;
    centre.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    return order(centre.x - me.x, -centre.z - me.y, me.look);
  };
  const gap = ({ list: [o], block, root }: Arrival): number => {
    const [i, j] = block ? [block.i, block.j] : (homeOf({ root })?.split(",").map(Number) ?? [NaN, NaN]),
      g = o.geometry as THREE.BufferGeometry | undefined;
    if (!Number.isNaN(i))
      return Math.hypot(
        Math.max(i * CELL - me.x, 0, me.x - (i + 1) * CELL),
        Math.max(j * CELL - me.y, 0, me.y - (j + 1) * CELL),
      );
    if (!g?.boundingSphere || "isBatchedMesh" in o || "isInstancedMesh" in o) return 0;
    centre.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    return Math.hypot(centre.x - me.x, -centre.z - me.y) - g.boundingSphere.radius;
  };
  const pictures = (o: Shown) =>
    materials(o)
      .flatMap((m) => [...Object.values(m), ...Object.values(facts(m).uniforms ?? {}).map((u) => u.value)].flat())
      .filter(
        (t): t is THREE.Texture =>
          t instanceof THREE.Texture &&
          t.version > 0 &&
          !t.isRenderTargetTexture &&
          !(t instanceof THREE.DepthTexture) &&
          Boolean((t.image as { width?: number } | null)?.width) &&
          facts(t).__version !== t.version &&
          !sent.has(t),
      );
  const queue = ({ rank }: Arrival) => (rank < 3 || !hasty ? Infinity : FEW);
  const advance = (a: Arrival, spent: () => number, most: number): void => {
    if (a.stage === "new") {
      if (a.list.some(empty)) {
        a.since = performance.now();
        return;
      }
      a.work = jobs(a.list);
      a.stage = "compiling";
      a.since = performance.now();
    }
    if (a.stage !== "compiling") return;
    for (; a.built < a.work.length; a.built += 1) {
      if (links <= 0 || shaders.waits() >= queue(a) || spent() > most) return;
      links -= shaders.build(a.work[a.built]).length;
      moved = performance.now();
    }
    if (!a.work.every(shaders.done)) return;
    a.stage = "sending";
    a.since = performance.now();
    const all = [...new Set(a.list.flatMap(pictures))];
    for (const t of all) sent.add(t);
    void Promise.all(all.map((t) => upload(t, [], a.rank < 3))).then(() => {
      a.stage = "ready";
      a.since = performance.now();
    });
  };
  const hide = (b: Block) => {
    for (const h of b.held)
      if (!unseen.has(h)) {
        unseen.add(h);
        appear(h, false);
      }
  };
  const circle = (i: number, j: number) => ring(i, j, Math.floor(me.x / CELL), Math.floor(me.y / CELL));
  const ringOf = (key?: string) => {
    const [i, j] = key?.split(",").map(Number) ?? [Infinity, Infinity];
    return circle(i, j);
  };
  const partners = (root: THREE.Object3D) =>
    root.parent && whole.has(root.parent) ? waiting.filter((a) => a.root.parent === root.parent) : [];
  const quiet = (a: Arrival) =>
    Math.max(
      resumed,
      ...[a, ...partners(a.root)].map(({ stage, since }) =>
        stage === "sending"
          ? Math.max(since, sentAt())
          : stage === "ready"
            ? since
            : Math.max(since, shaders.last(), moved),
      ),
    );
  const homeOf = ({ root }: Pick<Arrival, "root">): string | undefined => root.parent?.userData.block,
    housesOf = ({ i, j }: Block) => waiting.filter((a) => homeOf(a) === name(i, j));
  const early = (a: Arrival) => {
    const home = homeOf(a);
    return home !== undefined && waiting.some(({ block }) => block && name(block.i, block.j) === home);
  };
  /** The first thing a piece still waits for, or null when it can be shown. */
  const lack = ({ stage, block, root, since }: Arrival): string | null => {
    if (stage !== "ready") return stage;
    if (!partners(root).every((a) => a.stage === "ready" || a.list.some(empty))) return "partners";
    if (!block) return null;
    if (!planted) return "plants";
    if (homes(block.i, block.j) === "making") return "houses";
    if (!housesOf(block).every((a) => a.stage === "ready" && a.warm)) return "house pieces";
    if (block.roof === undefined) return "roofs";
    if (block.fine && !block.haveAir.value && performance.now() - since < PHOTO) return "air photo";
    return block.held.every((h) => h.bed.layers.isEnabled(0)) ? null : "batches";
  };
  const complete = (a: Arrival) => lack(a) === null;
  const kind = (o: Shown) =>
    [
      ...[o.material].flat().map((m) => facts(m).currentProgram?.id),
      o.castShadow &&
        [o.material].flat().map((m) => [...(facts(depthOf(o, m)).programs?.values() ?? [])].map((p) => p.id)),
      "isInstancedMesh" in o,
      "isBatchedMesh" in o,
      "isSkinnedMesh" in o,
    ].join("|");
  const one = (o: Shown, undo: (() => void)[]) => {
    const { frustumCulled, count } = o;
    o.layers.set(WARM);
    o.frustumCulled = false;
    if (count === 0) o.count = 1;
    undo.push(() => {
      o.layers.set(HIDDEN);
      o.frustumCulled = frustumCulled;
      if (count === 0) o.count = 0;
    });
    if (o instanceof THREE.BatchedMesh) {
      const h = waiting.flatMap((a) => a.block?.held ?? []).find((it) => it.bed === o),
        culled = o.perObjectFrustumCulled;
      o.perObjectFrustumCulled = false;
      if (h) appear(h, true);
      undo.push(() => {
        o.perObjectFrustumCulled = culled;
        if (h) appear(h, false);
      });
    }
    for (let p: THREE.Object3D | null = o; p && p !== scene; p = p.parent)
      if (!p.visible) {
        const q = p;
        q.visible = true;
        undo.push(() => {
          q.visible = false;
        });
      }
  };
  const warm = (list: Shown[], cast: boolean): void => {
    const { shadowMap } = renderer,
      due = shadowMap.needsUpdate,
      undo: (() => void)[] = [],
      shadow = cast && sun ? sun.shadow : null;
    for (const o of list) one(o, undo);
    renderer.getViewport(view);
    renderer.setViewport(0, 0, 1, 1);
    camera.layers.set(WARM);
    shadowMap.needsUpdate = cast;
    if (shadow) {
      const { map, mapSize } = shadow,
        { x, y } = mapSize;
      shadow.map = tiny;
      mapSize.set(16, 16);
      undo.push(() => {
        tiny = shadow.map;
        shadow.map = map;
        mapSize.set(x, y);
      });
    }
    watch(() => {
      renderer.render(scene, camera);
    }, "hidden draw");
    camera.layers.set(0);
    renderer.setViewport(view);
    shadowMap.needsUpdate = due;
    for (const back of undo.reverse()) back();
  };
  const seen = sightOf<Block>(
      (b) => new THREE.Sphere(new THREE.Vector3((b.i + 0.5) * CELL, CELL / 2, -(b.j + 0.5) * CELL), CELL * 1.5),
    ),
    fixed = sightOf(),
    always: { held: Held[] }[] = [];
  const show = (a: Arrival): void => {
    for (const o of a.list) o.layers.set(0);
    if (a.block) {
      a.block.plain = !a.block.haveAir.value;
      hide(a.block);
      seen.forget(a.block);
      a.block.group.visible = true;
      for (const h of a.block.held) appear(h, true);
      up.set(name(a.block.i, a.block.j), a.block);
    }
    tide += 1;
    moved = performance.now();
    waiting.splice(waiting.indexOf(a), 1);
  };
  const heat = (most: number): boolean => {
    const fresh = new Map<string, Shown>();
    for (const a of waiting) {
      if (fresh.size >= most) break;
      if (a.stage !== "ready" || a.warm) continue;
      const cold = a.list.map((o) => [kind(o), o] as const).filter(([k]) => !drawn.has(k));
      a.warm = cold.length === 0;
      for (const [k, o] of cold) if (fresh.size < most) fresh.set(k, o);
    }
    if (!fresh.size) return false;
    warm(
      [...fresh.values()],
      [...fresh.values()].some((o) => o.castShadow),
    );
    for (const k of fresh.keys()) drawn.add(k);
    return true;
  };
  const present = (room: number, most: number): void => {
    const now: Arrival[] = [];
    let sum = 0;
    for (const a of waiting) {
      if (
        !a.warm ||
        !complete(a) ||
        early(a) ||
        (a.block && circle(a.block.i, a.block.j) > most && !stuck(quiet(a), opened, performance.now()))
      )
        continue;
      const both = a.block ? [a, ...housesOf(a.block)] : [a],
        heavy = both.flatMap(({ list }) => list).reduce((all, o) => all + weight(o), 0);
      if (now.length && sum + heavy > room) break;
      now.push(...both);
      sum += heavy;
    }
    if (!now.length) return;
    warm(
      now.flatMap((a) => a.list),
      false,
    );
    for (const a of now) show(a);
  };
  const late: { what: string; on: string; at: number; ms: number }[] = [];
  const watch = (work: () => void, where = "visible frame"): void => {
    const before = shaders.newest(),
      from = performance.now();
    work();
    if (shaders.newest() === before) return;
    const ms = Math.round(performance.now() - from),
      fresh = new Map((renderer.info.programs ?? []).filter((p) => p.id > before).map((p) => [p.id, p.name]));
    const seen = new Map<number, Set<string>>();
    scene.traverse((o) => {
      if (drawable(o))
        for (const m of [...materials(o), ...(o.castShadow ? [o.material].flat().map((it) => depthOf(o, it)) : [])])
          for (const p of facts(m).programs?.values() ?? [])
            if (fresh.has(p.id))
              seen.set(
                p.id,
                (seen.get(p.id) ?? new Set()).add(`${o.name || o.parent?.name || o.type}/${m.name || m.type}`),
              );
    });
    for (const [id, what] of fresh)
      late.push({ what, on: [...(seen.get(id) ?? [])].slice(0, 4).join(", "), at: Math.round(from), ms });
    console.warn(
      `compiled in a ${where}`,
      ms,
      "ms",
      late
        .slice(-fresh.size)
        .map((l) => `${l.what} (${l.on})`)
        .join("; "),
    );
  };
  const room = () => (phase() !== "open" ? ALL : hasty ? MOST : pace.rest ? 0 : pace.room) * 1e6;
  const fallen = (b: Block, key: string): void => {
    if (b.gone) {
      up.delete(key);
      seen.forget(b);
    }
  };
  const step = (frame: number, coming: Iterable<string> = [], grown = true, housed = homes, rests = true): boolean => {
    homes = housed;
    const from = performance.now(),
      spent = () => performance.now() - from;
    const shut = phase() === "work",
      rushed = phase() !== "open",
      heavy = !rushed && !hurry && slow(pace, frame);
    if (!rushed && !hurry) pace = paced(pace, frame);
    if (shut) opened = null;
    else opened ??= from;
    const jammed = rushed && stalled(Math.max(moved, sentAt(), shaders.last(), ...waiting.map((a) => a.since)), from);
    for (const a of [...waiting]) {
      if (!within(a.root, scene)) {
        waiting.splice(waiting.indexOf(a), 1);
        for (const o of a.list) {
          known.delete(o);
          o.layers.set(0);
        }
      } else if (!complete(a) && (stuck(quiet(a), opened, from) || (jammed && ALONE.has(lack(a) ?? "")))) {
        console.warn(
          "shown before it was ready",
          lack(a),
          a.root.name || a.root.type,
          a.block ? `${a.block.i},${a.block.j}` : "",
        );
        show(a);
      } else {
        a.far = distance(a);
        if (a.block) hide(a.block);
      }
    }
    up.forEach(fallen);
    const beside = waiting.filter(({ block }) => block && circle(block.i, block.j) <= NEAR),
      needed = new Set<THREE.Object3D>(beside.flatMap(({ block }) => block?.held.map((h) => h.bed) ?? []));
    for (const a of waiting)
      a.rank =
        a.root.name === "plant" || needed.has(a.root) || ringOf(homeOf(a)) <= NEAR ? 1 : beside.includes(a) ? 2 : 3;
    waiting.sort((a, b) => a.rank - b.rank || a.far - b.far);
    planted = grown && !waiting.some((a) => a.root.name === "plant");
    const missing = [
        ...waiting.flatMap(({ block }) => (block ? [circle(block.i, block.j)] : [])),
        ...[...coming].filter((k) => !up.has(k)).map(ringOf),
      ],
      most = edge(missing);
    hasty = !rushed && most <= NEAR;
    kinds = haste(kinds, heavy);
    const hold = !rushed && !hasty && !rests;
    if (hold) resumed = from;
    links = rushed ? Infinity : LINKS;
    shaders.poll();
    if (rushed) {
      while (spent() < FULL && heat(CROWD));
      present(room(), Infinity);
    } else if (!hold && (hasty || !heavy)) {
      const heated = heat(hasty ? kinds : 1);
      if (!heated || (hasty && !heavy)) present(room(), most);
    }
    const time = rushed ? FULL : hasty ? BRISK : SLICE;
    if (!hold)
      for (const a of waiting) {
        if (spent() > time) break;
        if (a.stage !== "ready") advance(a, spent, time);
      }
    return opened !== null;
  };
  return {
    step,
    watch,
    late,
    open: () => opened !== null,
    admitted: (root: THREE.Object3D) => !waiting.some((a) => a.root === root),
    room,
    /** Milliseconds for sending pictures in one frame. An aerial picture takes 3 to 9 in Safari, so once the city is open one or two are enough, and none while the view turns. */
    time: (rests: boolean) => (phase() !== "open" ? Infinity : hasty ? BRISK : rests ? 2 : 0),
    tide: () => tide,
    /** Hides the blocks behind the player; without an eye all stand. */
    look: (eye: THREE.PerspectiveCamera | null, cast: Circle): void => {
      seen.step(up.values(), eye, cast, tide);
      fixed.step(always, eye, cast, always.length);
    },
    /** Pieces that belong to no block, such as bridges, hide behind the player too. */
    stands: (held: Held[]): void => {
      for (const h of held) always.push({ held: [h] });
    },
    together: <T extends THREE.Object3D>(group: T): T => {
      whole.add(group);
      return group;
    },
    ready: (i: number, j: number): number => {
      const b = up.get(name(i, j));
      return b && !b.gone ? 1 : 0;
    },
    waits: () => waiting.length,
    /** What is still on its way within so many metres; a batch that serves the whole city counts as near. */
    coming: (within: number) => waiting.filter((a) => !a.list.some(empty) && gap(a) <= within).length,
    /** The same pieces by name, each with what it waits for. */
    lacking: (within: number) =>
      waiting
        .filter((a) => !a.list.some(empty) && gap(a) <= within)
        .map(
          (a) =>
            `${a.block ? name(a.block.i, a.block.j) : a.root.name || a.root.type}: ${lack(a) ?? (a.warm ? "its turn" : "first draw")}`,
        ),
    shown: (b: Block) => up.get(name(b.i, b.j)) === b,
    block: <B extends Block>(b: B, now = false): B => {
      const a = waiting.find((it) => it.root === b.group);
      if (!a || now) {
        if (a) show(a);
        up.set(name(b.i, b.j), b);
        return b;
      }
      a.block = b;
      hide(b);
      return b;
    },
  };
};
