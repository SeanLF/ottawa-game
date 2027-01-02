import * as THREE from "three";
import { CELL, me, name, sentAt, upload } from "../../../base/core/runtime-globals.ts";
import { Marked } from "../../../base/core/versioned-map.ts";
import { appear, type Held } from "../../../base/drawing/batch.ts";
import { settle } from "../../../base/drawing/bundle-eligibility.ts";
import { shown } from "../../../base/drawing/shader-nodes/moving-objects.ts";
import { still } from "../../../base/quality/settings.ts";
import type { Phase } from "../../../interface/browser-page/loading-curtain.ts";
import type { State } from "../../buildings/houses/detail-level.ts";
import { eager, edge, MOST, NEAR, order, PHOTO, paced, ring, slow, stalled, stuck } from "./streaming-pace.ts";
import { type Circle, shadesHim, sightOf } from "./visibility-culling.ts";

const HIDDEN = 30,
  SLICE = 4,
  BRISK = 8,
  FULL = 40,
  ALL = 256;
type Shown = (THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite) & {
  count?: number;
  customDepthMaterial?: THREE.Material;
};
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
  stage: "new" | "sending" | "ready";
  rank: number;
  far: number;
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

const ALONE: ReadonlySet<string> = new Set(["sending", "partners", "roofs", "batches"]);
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
    up = new Marked<string, Block>(),
    unseen = new WeakSet<Held>(),
    centre = new THREE.Vector3();
  let opened: number | null = null,
    pace = eager,
    tide = 0,
    shaded = 0,
    sunny: Circle | null = null;
  const whole = new WeakSet<THREE.Object3D>();
  let moved = 0,
    resumed = 0,
    hasty = false,
    planted = false,
    homes: (i: number, j: number) => State = () => "none";
  const admit = (root: THREE.Object3D) => {
    const list: Shown[] = [];
    root.traverse((o) => {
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
        rank: 0,
        far: 0,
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
      .flatMap((m) => [...Object.values(m)].flat())
      .filter(
        (t): t is THREE.Texture =>
          t instanceof THREE.Texture &&
          t.version > 0 &&
          !t.isRenderTargetTexture &&
          !(t instanceof THREE.DepthTexture) &&
          Boolean((t.image as { width?: number } | null)?.width) &&
          !sent.has(t),
      );
  const advance = (a: Arrival): void => {
    if (a.stage !== "new") return;
    if (a.list.some(empty)) {
      a.since = performance.now();
      return;
    }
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
        stage === "sending" ? Math.max(since, sentAt()) : stage === "ready" ? since : Math.max(since, moved),
      ),
    );
  const homeOf = ({ root }: Pick<Arrival, "root">): string | undefined => root.parent?.userData.block,
    housesOf = ({ i, j }: Block) => waiting.filter((a) => homeOf(a) === name(i, j));
  const early = (a: Arrival) => {
    const home = homeOf(a);
    return home !== undefined && waiting.some(({ block }) => block && name(block.i, block.j) === home);
  };
  const lack = ({ stage, block, root, since }: Arrival): string | null => {
    if (stage !== "ready") return stage;
    if (!partners(root).every((a) => a.stage === "ready" || a.list.some(empty))) return "partners";
    if (!block) return null;
    if (!planted) return "plants";
    if (homes(block.i, block.j) === "making") return "houses";
    if (!housesOf(block).every((a) => a.stage === "ready")) return "house pieces";
    if (block.roof === undefined) return "roofs";
    if (block.fine && !block.haveAir.value && performance.now() - since < PHOTO) return "air photo";
    return block.held.every((h) => h.bed.layers.isEnabled(0)) ? null : "batches";
  };
  const complete = (a: Arrival) => lack(a) === null;
  const seen = sightOf<Block>(
      (b) => new THREE.Sphere(new THREE.Vector3((b.i + 0.5) * CELL, CELL / 2, -(b.j + 0.5) * CELL), CELL * 1.5),
    ),
    fixed = sightOf(),
    always: { held: Held[] }[] = [];
  const show = (a: Arrival): void => {
    for (const o of a.list) {
      shown(o);
      if (still() !== "alone") settle(o);
    }
    if (a.block) {
      a.block.plain = !a.block.haveAir.value;
      hide(a.block);
      seen.forget(a.block);
      a.block.group.visible = true;
      for (const h of a.block.held) appear(h, true);
      up.set(name(a.block.i, a.block.j), a.block);
    }
    tide += 1;
    if (shadesHim(gap(a), sunny)) shaded += 1;
    moved = performance.now();
    waiting.splice(waiting.indexOf(a), 1);
  };
  const present = (room: number, most: number): void => {
    const now: Arrival[] = [];
    let sum = 0;
    for (const a of waiting) {
      if (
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
    for (const a of now) show(a);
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
    const jammed = rushed && stalled(Math.max(moved, sentAt(), ...waiting.map((a) => a.since)), from);
    for (const a of [...waiting]) {
      if (!within(a.root, scene)) {
        waiting.splice(waiting.indexOf(a), 1);
        for (const o of a.list) {
          known.delete(o);
          shown(o);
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
    const hold = !rushed && !hasty && !rests;
    if (hold) resumed = from;
    if (rushed) present(room(), Infinity);
    else if (!hold && (hasty || !heavy)) present(room(), most);
    const time = rushed ? FULL : hasty ? BRISK : SLICE;
    if (!hold)
      for (const a of waiting) {
        if (spent() > time) break;
        if (a.stage !== "ready") advance(a);
      }
    return opened !== null;
  };
  return {
    step,
    open: () => opened !== null,
    admitted: (root: THREE.Object3D) => !waiting.some((a) => a.root === root),
    room,
    time: (rests: boolean) => (phase() !== "open" ? Infinity : hasty ? BRISK : rests ? 2 : 0),
    shaded: () => shaded,
    mark: () => up.mark,
    look: (eye: THREE.PerspectiveCamera | null, cast: Circle): void => {
      sunny = cast;
      seen.step(up.values(), eye, cast, tide);
      fixed.step(always, eye, cast, always.length);
    },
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
    coming: (within: number) => waiting.filter((a) => !a.list.some(empty) && gap(a) <= within).length,
    lacking: (within: number) =>
      waiting
        .filter((a) => !a.list.some(empty) && gap(a) <= within)
        .map((a) => `${a.block ? name(a.block.i, a.block.j) : a.root.name || a.root.type}: ${lack(a) ?? "its turn"}`),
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
