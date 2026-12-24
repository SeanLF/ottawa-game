import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me } from "./core";
import { glass, glow, panes } from "./design/glass";
import { named } from "./design/panes";
import names from "./design/parts.json";
import halls from "./transit/halls.json" with { type: "json" };

export interface Mark { name: string; file: string; x: number; y: number; z: number; turn: number; own: number[]; r: number; mx: number; my: number }
type Level = "close" | "near" | "far";
interface Placed extends Mark { made: Partial<Record<Level, THREE.Object3D>>; asked: Set<Level> }
const LEVELS: [Level, number][] = [["close", 45], ["near", 260], ["far", 12000]];
const surface: Record<string, Partial<THREE.MeshStandardMaterialParameters>> = {
  glass_clear: { roughness: 0.05, transparent: true, opacity: 0.35 }, gold: { roughness: 0.3, metalness: 0.9 },
  copper_green: { roughness: 0.7 }, copper_brown: { roughness: 0.6 }, iron: { roughness: 0.6, metalness: 0.4 }, room: { roughness: 1 },
};
export const landmarks = async (scene: THREE.Scene) => {
  const list: Placed[] = (await (await fetch("/models/index.json")).json()).map((m: Mark) => ({ ...m, made: {}, asked: new Set() })), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), made = new Map<string, THREE.Material>();
  const dress = (material: THREE.Material, flat: boolean) => {
    const key = `${material.name}${flat ? " flat" : ""}`, old = made.get(key);
    if (old) return old;
    const m = material.name === "glass_window" ? glass() : material.name === "glow" ? glow() : material as THREE.MeshStandardMaterial;
    m.vertexColors = material.name !== "glass_window";
    m.side = THREE.DoubleSide;
    Object.assign(m, surface[material.name] ?? (material === m ? { roughness: 0.85 } : {}));
    m.flatShading = flat;
    made.set(key, m);
    return m;
  };
  const load = async (mark: Placed, tag: Level) => {
    const { scene: thing } = await loader.loadAsync(`/models/${mark.file}-${tag}.glb`);
    thing.updateMatrixWorld(true);
    const parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
    thing.traverse((o) => { if (o instanceof THREE.Mesh) parts.push(o); });
    const right = named(parts.map(({ material: { name, color } }) => ({ name, white: color.r + color.g + color.b === 3 })), (names as Record<string, string[]>)[mark.file] ?? []);
    parts.forEach((o, k) => {
      if (tag === "far") o.geometry.deleteAttribute("normal");
      const flat = !(o.geometry as THREE.BufferGeometry).attributes.normal;
      if (o.material.name !== right[k]) { o.material = o.material.clone(); o.material.name = right[k]; }
      if (right[k] === "glass_window") panes(o);
      o.material = dress(o.material, flat) as THREE.MeshStandardMaterial;
      o.castShadow = o.receiveShadow = true;
    });
    thing.position.set(mark.x, mark.z, -mark.y);
    thing.rotation.y = mark.turn;
    thing.visible = false;
    scene.add(thing);
    mark.made[tag] = thing;
  };
  const show = (hidden: (own: number) => boolean) => {
    for (const mark of list) {
      const far = Math.hypot(mark.mx - me.x, mark.my - me.y) - mark.r;
      const now = mark.own.some(hidden) ? -1 : LEVELS.findIndex(([, to]) => far < to);
      if (now >= 0) {
        const [tag] = LEVELS[now];
        if (!mark.asked.has(tag)) { mark.asked.add(tag); load(mark, tag).catch((e) => { console.warn("no model", mark.file, tag, String(e)); }); }
      }
      const best = now < 0 ? undefined : LEVELS.slice(now).find(([tag]) => mark.made[tag]) ?? LEVELS.slice(0, now).findLast(([tag]) => mark.made[tag]);
      for (const [tag] of LEVELS) { const thing = mark.made[tag]; if (thing) thing.visible = tag === best?.[0]; }
    }
  };
  for (const mark of list) { mark.asked.add("far"); load(mark, "far").catch((e) => { console.warn("no model", mark.file, String(e)); }); }
  return { own: new Set([...list.flatMap((m) => m.own), ...halls]), list, show };
};
