import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me } from "./core";

interface Mark { name: string; file: string; x: number; y: number; z: number; turn: number; own: number[]; r: number; mx: number; my: number }
interface Placed extends Mark { far?: THREE.Object3D; near?: THREE.Object3D; asked?: boolean }
const NEAR = 260;
const surface: Record<string, Partial<THREE.MeshStandardMaterialParameters>> = {
  glass_window: { roughness: 0.08, metalness: 0.2 }, glass_clear: { roughness: 0.05, transparent: true, opacity: 0.35 }, gold: { roughness: 0.3, metalness: 0.9 },
  copper_green: { roughness: 0.7 }, copper_brown: { roughness: 0.6 }, iron: { roughness: 0.6, metalness: 0.4 }, room: { roughness: 1 },
};
export const landmarks = async (scene: THREE.Scene) => {
  const list: Placed[] = await (await fetch("/models/index.json")).json(), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), made = new Map<string, THREE.Material>();
  const dress = (material: THREE.Material) => {
    const old = made.get(material.name);
    if (old) return old;
    const m = material as THREE.MeshStandardMaterial;
    m.vertexColors = true;
    m.side = THREE.DoubleSide;
    Object.assign(m, surface[m.name] ?? { roughness: 0.85 });
    made.set(m.name, m);
    return m;
  };
  const load = async (mark: Placed, tag: "near" | "far") => {
    const { scene: thing } = await loader.loadAsync(`/models/${mark.file}-${tag}.glb`);
    thing.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = Array.isArray(o.material) ? o.material.map(dress) : dress(o.material);
      o.castShadow = o.receiveShadow = true;
    });
    thing.position.set(mark.x, mark.z, -mark.y);
    thing.rotation.y = mark.turn;
    scene.add(thing);
    mark[tag] = thing;
  };
  const show = () => {
    for (const mark of list) {
      const far = Math.hypot(mark.mx - me.x, mark.my - me.y) - mark.r;
      if (far < NEAR && !mark.asked) { mark.asked = true; load(mark, "near").catch((e) => { console.warn("no model", mark.file, String(e)); }); }
      if (mark.near) mark.near.visible = far < NEAR * 1.2;
      if (mark.far) mark.far.visible = !mark.near?.visible && far < 1100;
    }
  };
  for (const mark of list) load(mark, "far").catch((e) => { console.warn("no model", mark.file, String(e)); });
  return { own: new Set(list.flatMap((m) => m.own)), list, show };
};
