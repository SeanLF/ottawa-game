import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { cameraPosition, float, pmremTexture, positionWorld, reflectVector, roughness, smoothstep, texture, uniform, vec2, vec3, atan, asin } from "three/tsl";
import { CSMShadowNode } from "three/addons/csm/CSMShadowNode.js";
import { LightProbeGrid } from "three/addons/lighting/LightProbeGrid.js";
import told from "../skins/told.json";
import { picture } from "./sets.ts";

export type Hour = "noon" | "evening" | "night";
export const hourOf = (hour: number): Hour => (hour < 6 || hour >= 21 ? "night" : hour >= 18 ? "evening" : "noon");
const MOODS = {
  noon: { sky: "noon", dim: 1, sun: 2.6, warm: [1.05, 0.97, 0.82], exposure: 0.5 },
  evening: { sky: "evening", dim: 0.8, sun: 1.25, warm: [1.15, 0.85, 0.52], exposure: 0.62 },
  night: { sky: "evening", dim: 0.012, sun: 0.004, warm: [0.5, 0.7, 1.2], exposure: 1.5 },
} as const;
const GRIDS = [{ wide: 640, high: 60, across: 10, up: 2, far: 200, rank: 0 }, { wide: 150, high: 25, across: 22, up: 4, far: 90, rank: 1 }], BATCH = 48, MIRROR = 2.4;

export const sky = async (mood: Hour, way: THREE.Vector3) => {
  const { sky: name, dim, sun, warm, exposure } = MOODS[mood], row = told.skies[name], map = await picture(`sky-${name}`, true), turn = Math.atan2(way.z, way.x) / (Math.PI * 2) + 0.5 - row.turn;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const tint = mood === "night" ? vec3(0.45, 0.65, 1.25) : vec3(1);
  const colour = (d: Node<"vec3">) => {
    const u = atan(d.z, d.x).div(Math.PI * 2).add(0.5 - turn), v = float(0.5).sub(asin(d.y.clamp(float(-0.02), float(1))).div(Math.PI)).div(row.share), c = texture(map, vec2(u, v.oneMinus())).level(float(0)).rgb;
    return c.div(c.oneMinus().max(0.02)).mul(tint).mul(dim);
  };
  const lit = new THREE.Color(...(row.sun.map((v, k) => v * warm[k] * sun) as [number, number, number]));
  return { colour, sun: lit, exposure, haze: row.sky.map((v, k) => (v / Math.PI) * dim * (mood === "night" ? [0.45, 0.65, 1.25][k] : 1)) };
};

export const sunlight = (colour: THREE.Color, way: THREE.Vector3, cascades: boolean) => {
  const sun = new THREE.DirectionalLight(colour, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  Object.assign(sun.shadow, { bias: -0.00015, normalBias: 0.03, radius: 1.6 });
  Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 700 });
  sun.position.copy(way).multiplyScalar(300);
  if (!cascades) return sun;
  const csm = new CSMShadowNode(sun, { cascades: 3, maxFar: 170, mode: "practical", lightMargin: 180 });
  csm.fade = true;
  sun.shadow.shadowNode = csm;
  return sun;
};
export const mirror = { map: null as THREE.Texture | null, much: uniform(1) };
class Mirror extends THREE.LightingNode {
  setup(builder: THREE.NodeBuilder): undefined {
    if (!mirror.map) return;
    const { radiance } = builder.context as unknown as { radiance: Node<"vec3"> & { addAssign: (v: Node<"vec3">) => void } };
    radiance.addAssign(pmremTexture(mirror.map, reflectVector, roughness).mul(mirror.much) as unknown as Node<"vec3">);
  }
}
const mirrors = <T extends new (...a: any[]) => THREE.NodeMaterial>(Base: T) => class extends Base { setupEnvironment(): never { return new Mirror() as never; } };
export class Stuff extends mirrors(THREE.MeshStandardNodeMaterial) {}
export class Glazing extends mirrors(THREE.MeshPhysicalNodeMaterial) {}
export class Leaf extends mirrors(THREE.MeshSSSNodeMaterial) {}
export const bounced = async (renderer: THREE.WebGPURenderer, scene: THREE.Scene, middle: THREE.Vector3, tell: (text: string) => void): Promise<LightProbeGrid[]> => {
  const grids: LightProbeGrid[] = [];
  for (const { wide, high, across, up, far, rank } of GRIDS) {
    const grid = new LightProbeGrid(wide, high, wide, across, up, across), all = across * across * up;
    grid.position.copy(middle).add(new THREE.Vector3(0, high / 2 - 1.2, 0));
    grid.priority = rank;
    scene.add(grid);
    grids.push(grid);
    for (const pass of [0, 1]) for (let start = 0; start < all; start += BATCH) {
      grid.bake(renderer, scene, { cubemapSize: 8, near: 0.15, far, start, count: Math.min(BATCH, all - start), pass });
      tell(`light ${Math.round(((pass * all + start) / all) * 50)} %`);
      await new Promise((go) => { setTimeout(go); });
    }
  }
  return grids;
};
export const caught = (renderer: THREE.WebGPURenderer, scene: THREE.Scene, middle: THREE.Vector3): THREE.Texture => new THREE.PMREMGenerator(renderer).fromScene(scene, 0, 0.3, 900, { position: middle.clone().add(new THREE.Vector3(0, MIRROR, 0)), size: 512 }).texture;
export const hazy = (haze: readonly number[]) => {
  const [r, g, b] = haze, far = positionWorld.distance(cameraPosition);
  return { colour: vec3(r, g, b), much: smoothstep(60, 900, far).mul(0.75) };
};
