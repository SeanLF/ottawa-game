import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, uni } from "./core";
import { clear, glass, glow, panes } from "./design/glass";
import { named } from "./design/panes";
import names from "./design/parts.json";
import { runs } from "./design/pieces";
import { oneCopy } from "./onecopy";
import looks from "./parts/looks.json" with { type: "json" };
import { glassy, solid } from "./parts/skin";
import halls from "./transit/halls.json" with { type: "json" };

type Level = "close" | "near" | "far";
type City = "today" | "solarpunk";
export interface Mark { name: string; file: string; x: number; y: number; z: number; turn: number; own: number[]; r: number; mx: number; my: number; levels?: Level[]; clear?: number; cities?: City[] }
interface Placed extends Mark { made: Partial<Record<Level, THREE.Object3D>>; asked: Set<Level> }
type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const MOST = 90_000;
const LEVELS: [Level, number][] = [["close", 45], ["near", 260], ["far", 12000]];
const surface: Record<string, Partial<THREE.MeshStandardMaterialParameters>> = {
  gold: { roughness: 0.3, metalness: 0.9 },
  copper_green: { roughness: 0.7 }, copper_brown: { roughness: 0.6 }, iron: { roughness: 0.6, metalness: 0.4 }, room: { roughness: 1 },
};
const special: Record<string, () => THREE.MeshStandardMaterial> = { glass_window: glass, glass_clear: clear, glow, parts_solid: solid, parts_glass: glassy };
/** One part as pieces of at most MOST triangles, so that no single frame has to send a whole building to the graphics card. */
const pieces = ({ geometry: g, matrixWorld }: Part, material: THREE.Material): THREE.Mesh[] => runs(g.index?.array ?? Uint32Array.from({ length: g.attributes.position.count }, (_, k) => k), MOST).map(({ from, to, low, high }) => {
  const own = new THREE.BufferGeometry(), shared = new Map<THREE.InterleavedBuffer, THREE.InterleavedBuffer>(), list = (g.index?.array ?? Uint32Array.from({ length: to }, (_, k) => k)).slice(from, to);
  for (const [name, a] of Object.entries(g.attributes)) {
    if (a instanceof THREE.InterleavedBufferAttribute) {
      const { array, stride } = a.data, part = shared.get(a.data) ?? new THREE.InterleavedBuffer(array.subarray(low * stride, high * stride), stride);
      shared.set(a.data, part);
      own.setAttribute(name, new THREE.InterleavedBufferAttribute(part, a.itemSize, a.offset, a.normalized));
    } else own.setAttribute(name, new THREE.BufferAttribute(a.array.subarray(low * a.itemSize, high * a.itemSize), a.itemSize, a.normalized));
  }
  const mine = high - low < 65536 ? new Uint16Array(list.length) : new Uint32Array(list.length);
  list.forEach((at, k) => { mine[k] = at - low; });
  own.setIndex(new THREE.BufferAttribute(mine, 1));
  own.computeBoundingSphere();
  const m = new THREE.Mesh(oneCopy(own), material);
  m.applyMatrix4(matrixWorld);
  m.castShadow = m.receiveShadow = !material.transparent;
  return m;
});
/** How much of the solarpunk city stands at a place, 0 to 1, as dreamAt in the shaders says it. */
const dreamAt = (x: number, y: number) => { const { x: a, y: b, z: r, w: on } = uni.uWave.value, w = THREE.MathUtils.smoothstep(r - Math.hypot(x - a, y - b), 0, 45); return on > 0.5 ? w : 1 - w; };
/** The block keeps the walls of a building whose model stands in only one city: it shows them in the other one. */
const both = ({ cities }: Pick<Mark, "cities">) => !cities || cities.length === 2;
const through = (thing: THREE.Object3D) => thing.children.every((o) => o.layers.isEnabled(0));
export const landmarks = async (scene: THREE.Scene) => {
  const list: Placed[] = (await Promise.all(["index.json", `kit/parts-${looks.version}.json`].map((f) => fetch(`/models/${f}`).then((r) => (r.ok ? r.json() : []))))).flat().map((m: Mark) => ({ ...m, made: {}, asked: new Set() })), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), made = new Map<string, THREE.Material>();
  const dress = (material: THREE.Material, flat: boolean) => {
    const key = `${material.name}${flat ? " flat" : ""}`, old = made.get(key);
    if (old) return old;
    const m = special[material.name]?.() ?? material as THREE.MeshStandardMaterial;
    m.vertexColors = !/^glass/.test(material.name);
    m.side = THREE.DoubleSide;
    Object.assign(m, surface[material.name] ?? (material === m ? { roughness: 0.85 } : {}));
    m.flatShading = flat;
    made.set(key, m);
    return m;
  };
  const load = async (mark: Placed, tag: Level) => {
    const { scene: whole } = await loader.loadAsync(`/models/${mark.file}-${tag}.glb`), thing = new THREE.Group(), parts: Part[] = [];
    whole.updateMatrixWorld(true);
    whole.traverse((o) => { if (o instanceof THREE.Mesh) parts.push(o); });
    const right = named(parts.map(({ material: { name, color } }) => ({ name, white: color.r + color.g + color.b === 3 })), (names as Record<string, string[]>)[mark.file] ?? []);
    const ready = parts.flatMap((o, k) => {
      if (tag === "far") o.geometry.deleteAttribute("normal");
      const flat = !(o.geometry as THREE.BufferGeometry).attributes.normal;
      if (o.material.name !== right[k]) { o.material = o.material.clone(); o.material.name = right[k]; }
      if (/^glass/.test(right[k])) panes(o);
      return pieces(o, dress(o.material, flat));
    });
    thing.position.set(mark.x, mark.z, -mark.y);
    thing.rotation.y = mark.turn;
    thing.visible = false;
    scene.add(thing);
    thing.updateMatrixWorld(true);
    thing.add(...ready);
    mark.made[tag] = thing;
  };
  const show = (hidden: (own: number) => boolean) => {
    for (const mark of list) {
      const far = Math.hypot(mark.mx - me.x, mark.my - me.y) - mark.r, levels = LEVELS.filter(([tag]) => mark.levels?.includes(tag) ?? true);
      const dream = both(mark) ? 0 : dreamAt(mark.mx, mark.my), now = mark.own.some(hidden) || dream > 0.98 ? -1 : levels.findIndex(([, to]) => far < to);
      if (now >= 0) {
        const [tag] = levels[now];
        if (!mark.asked.has(tag)) { mark.asked.add(tag); load(mark, tag).catch((e) => { console.warn("no model", mark.file, tag, String(e)); }); }
      }
      const has = ([tag]: [Level, number]) => { const thing = mark.made[tag]; return thing !== undefined && through(thing); }, best = now < 0 ? undefined : levels.slice(now).find(has) ?? levels.slice(0, now).findLast(has);
      for (const [tag] of LEVELS) { const thing = mark.made[tag]; if (!thing) continue; thing.visible = tag === best?.[0]; if (thing.visible && thing.scale.y !== 1 - dream) { thing.scale.y = 1 - dream; thing.updateMatrixWorld(true); } }
    }
  };
  for (const mark of list) { mark.asked.add("far"); load(mark, "far").catch((e) => { console.warn("no model", mark.file, String(e)); }); }
  const bare = list.filter((m) => m.clear), thin = (trees: Float32Array, sort: Float32Array): [Float32Array, Float32Array] => {
    const free = sort.map((_, k) => Number(bare.every((m) => Math.hypot(m.x - trees[k * 6], m.y - trees[k * 6 + 1]) > (m.clear ?? 0))));
    return free.every(Boolean) ? [trees, sort] : [trees.filter((_, k) => free[Math.floor(k / 6)]), sort.filter((_, k) => free[k])];
  };
  return { thin, own: new Set([...list.filter(both).flatMap((m) => m.own), ...halls]), today: new Set(list.filter((m) => !both(m)).flatMap((m) => m.own)), list, show };
};
