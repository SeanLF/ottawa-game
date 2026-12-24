import * as THREE from "three";
import type { Held } from "../batch";
import { CELL, me, name, sentAt, upload } from "../core";
import { eager, edge, opens, order, paced, ring, stuck } from "./arrival";
import { builder, depthOf, type Job, jobs, type Program, type Shown } from "./shaders";

const HIDDEN = 30, WARM = 31, SLICE = 4, FULL = 12, LINKS = 1, MANY = 6, FEW = 8;
interface Known { programs?: Map<string, Program>; currentProgram?: Program; uniforms?: Record<string, { value: unknown }>; __version?: number }
interface Block { i: number; j: number; group: THREE.Object3D; held: Held[]; haveAir: { value: number }; roof?: unknown; gone?: boolean }
interface Arrival { root: THREE.Object3D; list: Shown[]; since: number; stage: "new" | "compiling" | "sending" | "ready"; work: Job[]; built: number; far: number; first: boolean; block?: Block }
const drawable = (o: THREE.Object3D): o is Shown => "material" in o && Boolean(o.material);
const materials = (o: Shown) => [o.material, o.customDepthMaterial ?? []].flat();
const empty = (o: Shown) => o instanceof THREE.BatchedMesh && !o.geometry.getAttribute("position");
const weight = (o: Shown) => { const g = o.geometry as THREE.BufferGeometry; let sum = g.index?.array.byteLength ?? 0; for (const a of new Set(Object.values(g.attributes).map((it) => ("data" in it ? it.data : it).array))) sum += a.byteLength; return sum; };
const within = (o: THREE.Object3D, scene: THREE.Scene) => { let p: THREE.Object3D | null = o; while (p && p !== scene) p = p.parent; return p === scene; };

export const gate = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, hurry: boolean) => {
  const waiting: Arrival[] = [], known = new WeakSet<THREE.Object3D>(), sent = new WeakSet<THREE.Texture>(), drawn = new Set<string>(), up = new Map<string, Block>(), unseen = new WeakSet<Held>(), view = new THREE.Vector4(), born = performance.now(), centre = new THREE.Vector3();
  const facts = (what: object) => renderer.properties.get(what) as Known;
  let opened: number | null = null, far = false, pace = eager, tide = 0, tiny: THREE.LightShadow["map"] = null, sun: THREE.DirectionalLight | null = null;
  const whole = new Set<THREE.Object3D>(), shaders = builder(renderer, scene, camera);
  let links = MANY, moved = 0;
  const admit = (root: THREE.Object3D) => {
    const list: Shown[] = [];
    root.traverse((o) => {
      if ("isLight" in o) { o.layers.enable(WARM); if (o instanceof THREE.DirectionalLight && o.castShadow) sun = o; }
      if (!drawable(o)) o.addEventListener("childadded", added);
      else if (!known.has(o)) { known.add(o); o.layers.set(HIDDEN); list.push(o); if (o instanceof THREE.BatchedMesh && !materials(o).some((m) => m.transparent)) o.perObjectFrustumCulled = o.sortObjects = false; }
    });
    if (list.length) waiting.push({ root, list, since: performance.now(), stage: "new", work: [], built: 0, far: 0, first: false });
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
  const pictures = (o: Shown) => materials(o).flatMap((m) => [...Object.values(m), ...Object.values(facts(m).uniforms ?? {}).map((u) => u.value)].flat())
    .filter((t): t is THREE.Texture => t instanceof THREE.Texture && t.version > 0 && !t.isRenderTargetTexture && !(t instanceof THREE.DepthTexture) && Boolean((t.image as { width?: number } | null)?.width) && facts(t).__version !== t.version && !sent.has(t));
  const advance = (a: Arrival, spent: () => number, most: number): void => {
    if (a.stage === "new") { if (a.list.some(empty)) { a.since = performance.now(); return; } a.work = jobs(a.list); a.stage = "compiling"; a.since = performance.now(); }
    if (a.stage !== "compiling") return;
    for (; a.built < a.work.length; a.built += 1) {
      if (links <= 0 || (opened === null && !a.first && shaders.waits() >= FEW) || spent() > most) return;
      links -= shaders.build(a.work[a.built]).length;
      moved = performance.now();
    }
    if (!a.work.every(shaders.done)) return;
    a.stage = "sending";
    a.since = performance.now();
    const all = [...new Set(a.list.flatMap(pictures))];
    for (const t of all) sent.add(t);
    Promise.all(all.map((t) => upload(t))).then(() => { a.stage = "ready"; a.since = performance.now(); });
  };
  const hide = (b: Block) => { if (!b.gone) for (const h of b.held) if (!unseen.has(h)) { unseen.add(h); h.bed.setVisibleAt(h.instance, false); } };
  const circle = (i: number, j: number) => ring(i, j, Math.floor(me.x / CELL), Math.floor(me.y / CELL));
  const partners = (root: THREE.Object3D) => root.parent && whole.has(root.parent) ? waiting.filter((a) => a.root.parent === root.parent) : [];
  const quiet = (a: Arrival) => Math.max(...[a, ...partners(a.root)].map(({ stage, since }) => (stage === "sending" ? Math.max(since, sentAt()) : stage === "ready" ? since : Math.max(since, shaders.last(), moved))));
  const complete = ({ stage, block, root }: Arrival) => stage === "ready" && partners(root).every((a) => a.stage === "ready" || a.list.some(empty)) && (!block || (block.roof !== undefined && block.haveAir.value === 1 && block.held.every((h) => h.bed.layers.isEnabled(0))));
  const kind = (o: Shown) => [...[o.material].flat().map((m) => facts(m).currentProgram?.id), o.castShadow && [o.material].flat().map((m) => [...facts(depthOf(o, m)).programs?.values() ?? []].map((p) => p.id)), "isInstancedMesh" in o, "isBatchedMesh" in o, "isSkinnedMesh" in o].join("|");
  const one = (o: Shown, undo: (() => void)[]) => {
    const { frustumCulled, count } = o;
    o.layers.set(WARM);
    o.frustumCulled = false;
    if (count === 0) o.count = 1;
    undo.push(() => { o.layers.set(HIDDEN); o.frustumCulled = frustumCulled; if (count === 0) o.count = 0; });
    if (o instanceof THREE.BatchedMesh) {
      const h = waiting.flatMap((a) => a.block?.held ?? []).find((it) => it.bed === o), culled = o.perObjectFrustumCulled;
      o.perObjectFrustumCulled = false;
      if (h) h.bed.setVisibleAt(h.instance, true);
      undo.push(() => { o.perObjectFrustumCulled = culled; if (h) h.bed.setVisibleAt(h.instance, false); });
    }
    for (let p: THREE.Object3D | null = o; p && p !== scene; p = p.parent) if (!p.visible) { const q = p; q.visible = true; undo.push(() => { q.visible = false; }); }
  };
  const warm = (list: Shown[], cast: boolean): void => {
    const { shadowMap } = renderer, due = shadowMap.needsUpdate, undo: (() => void)[] = [], shadow = cast && sun ? sun.shadow : null;
    for (const o of list) one(o, undo);
    renderer.getViewport(view);
    renderer.setViewport(0, 0, 1, 1);
    camera.layers.set(WARM);
    shadowMap.needsUpdate = cast;
    if (shadow) { const { map, mapSize } = shadow, { x, y } = mapSize; shadow.map = tiny; mapSize.set(16, 16); undo.push(() => { tiny = shadow.map; shadow.map = map; mapSize.set(x, y); }); }
    watch(() => { renderer.render(scene, camera); }, "hidden draw");
    camera.layers.set(0);
    renderer.setViewport(view);
    shadowMap.needsUpdate = due;
    for (const back of undo.reverse()) back();
  };
  const show = (a: Arrival): void => {
    for (const o of a.list) o.layers.set(0);
    if (a.block) { hide(a.block); for (const h of a.block.held) h.bed.setVisibleAt(h.instance, true); up.set(name(a.block.i, a.block.j), a.block); }
    tide += 1;
    moved = performance.now();
    waiting.splice(waiting.indexOf(a), 1);
  };
  const present = (kinds: number, room: number, most: number): void => {
    const now: Arrival[] = [];
    let sum = 0;
    for (const a of waiting.filter((one) => complete(one) && (!one.block || circle(one.block.i, one.block.j) <= most || stuck(quiet(one), opened, performance.now())))) {
      const fresh = new Map<string, Shown>();
      for (const o of a.list) { const k = kind(o); if (!drawn.has(k) && !fresh.has(k)) fresh.set(k, o); }
      if (fresh.size) {
        if (now.length || !kinds) break;
        const next = [...fresh].slice(0, kinds);
        warm(next.map(([, o]) => o), next.some(([, o]) => o.castShadow));
        for (const [k] of next) drawn.add(k);
        if (opened !== null || next.length < fresh.size) return;
      }
      const heavy = a.list.reduce((all, o) => all + weight(o), 0);
      if (now.length && sum + heavy > room) break;
      now.push(a);
      sum += heavy;
    }
    if (!now.length) return;
    warm(now.flatMap((a) => a.list), false);
    for (const a of now) show(a);
  };
  const late: { what: string; on: string; at: number; ms: number }[] = [];
  const watch = (work: () => void, where = "visible frame"): void => {
    const before = shaders.newest(), from = performance.now();
    work();
    if (shaders.newest() === before) return;
    const ms = Math.round(performance.now() - from), fresh = new Map((renderer.info.programs ?? []).filter((p) => p.id > before).map((p) => [p.id, p.name]));
    const seen = new Map<number, Set<string>>();
    scene.traverse((o) => { if (drawable(o)) for (const m of [...materials(o), ...(o.castShadow ? [o.material].flat().map((it) => depthOf(o, it)) : [])]) for (const p of facts(m).programs?.values() ?? []) if (fresh.has(p.id)) seen.set(p.id, (seen.get(p.id) ?? new Set()).add(`${o.name || o.parent?.name || o.type}/${m.name || m.type}`)); });
    for (const [id, what] of fresh) late.push({ what, on: [...seen.get(id) ?? []].slice(0, 4).join(", "), at: Math.round(from), ms });
    console.warn(`compiled in a ${where}`, ms, "ms", late.slice(-fresh.size).map((l) => `${l.what} (${l.on})`).join("; "));
  };
  const step = (frame: number, coming: Iterable<string> = []): boolean => {
    const from = performance.now(), spent = () => performance.now() - from;
    if (opened !== null && !hurry) pace = paced(pace, frame);
    for (const a of [...waiting]) {
      if (!within(a.root, scene)) { waiting.splice(waiting.indexOf(a), 1); for (const o of a.list) { known.delete(o); o.layers.set(0); } }
      else if (!complete(a) && stuck(quiet(a), opened, from)) { console.warn("shown before it was ready", a.stage, a.root.name || a.root.type, a.block ? `${a.block.i},${a.block.j}` : ""); show(a); }
      else { a.far = distance(a); if (a.block) hide(a.block); }
    }
    for (const [key, b] of up) if (b.gone) up.delete(key);
    waiting.sort((a, b) => Number(b.first) - Number(a.first) || a.far - b.far);
    const missing = [...waiting.flatMap(({ block }) => (block ? [circle(block.i, block.j)] : [])), ...[...coming].filter((k) => !up.has(k)).map((k) => { const [i, j] = k.split(","); return circle(Number(i), Number(j)); })], most = edge(missing);
    links = opened === null ? MANY : LINKS;
    shaders.poll();
    if (pace.rest === 0) {
      present(opened === null ? 4 : 1, pace.room * 1e6, most);
      const time = opened === null ? FULL : SLICE;
      for (const a of waiting) { if (spent() > time) break; if (a.stage !== "ready") advance(a, spent, time); }
    }
    const first = waiting.filter((a) => a.first && !a.list.some(empty));
    if (opened === null && opens({ far, first: first.length, age: from - born })) {
      if (!far || first.length) console.warn("opened before the far city was ready", first.map((a) => `${a.stage} ${a.root.name || a.root.type}`));
      opened = from;
      for (const a of waiting) a.first = false;
    }
    return opened !== null;
  };
  return {
    step, watch, late,
    open: () => opened !== null,
    room: () => (pace.rest ? 0 : pace.room * 1e6),
    tide: () => tide,
    together: <T extends THREE.Object3D>(group: T): T => { whole.add(group); return group; },
    ready: (i: number, j: number): number => { const b = up.get(name(i, j)); return b && !b.gone ? 1 : 0; },
    waits: () => waiting.length,
    shown: (b: Block) => up.get(name(b.i, b.j)) === b,
    beyond: <T extends { group: THREE.Object3D }>(making: Promise<T>): Promise<T> => {
      for (const a of waiting) a.first = true;
      making.then(({ group }) => { for (const a of waiting) if (a.root === group) a.first = true; far = true; }, () => { far = true; });
      return making;
    },
    block: <B extends Block>(b: B, now = false): B => {
      const a = waiting.find((it) => it.root === b.group);
      if (!a || now) { if (a) show(a); up.set(name(b.i, b.j), b); return b; }
      a.block = b;
      hide(b);
      return b;
    },
  };
};
