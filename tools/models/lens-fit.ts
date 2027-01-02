import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { lensOf } from "../../src/base/contracts/vehicles.ts";
import bikes from "../../src/life/people/bake-bikes.json" with { type: "json" };
import take from "../../src/life/public-transport/bus-takeover.json" with { type: "json" };
import { type Depths, discOf, ENDS } from "../../src/life/traffic/headlight-lenses.ts";
import { placed } from "../../src/life/traffic/instanced-wheels.ts";

export const BASE = new URL("../../builder/page/models/rides/", import.meta.url);
export const PRESENT = existsSync(BASE);
const LISTS = [
    "index",
    "school-1",
    "police-1",
    "rescue-1",
    "decorated-1",
    "works-4",
    "apron-2",
    "machines-4",
    "small-4",
    "drawn-1",
    "bikes-2",
    "motorcycle-1",
    "transit",
  ],
  LEVELS = ["near", "far"],
  DEPTH = 0.09,
  OFFSET = 0.008,
  PLACES = 1e6;
const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

export const fitted = (body: THREE.BufferGeometry, id: string): Depths => {
  const mesh = new THREE.Mesh(body, material),
    ray = new THREE.Raycaster(),
    row = lensOf(id),
    out: Depths = {};
  ray.far = DEPTH * 2;
  for (const end of ENDS) {
    const pane = row?.[end];
    if (!pane) continue;
    const way = end === "head" ? 1 : -1,
      sides = [-1, 1].map((side) => {
        const at = discOf(pane, end, side).getAttribute("position");
        return Array.from({ length: at.count }, (_, i) => {
          ray.set(new THREE.Vector3(at.getX(i), at.getY(i), pane[2] + way * DEPTH), new THREE.Vector3(0, 0, -way));
          const [hit] = ray.intersectObject(mesh);
          return hit ? Math.round((hit.point.z + way * OFFSET) * PLACES) / PLACES : null;
        });
      });
    if (sides.flat().every((z) => z !== null)) out[end] = sides as number[][];
  }
  return out;
};

const bikeFiles = new Map<string, string>(
  Object.entries(bikes.bikes).flatMap(([id, spec]) => ("file" in spec ? [[`bike-${id}`, spec.file] as const] : [])),
);
const wanted = (): [id: string, body: string][] => {
  const found = new Map<string, [string, string]>();
  for (const name of LISTS)
    for (const row of JSON.parse(readFileSync(new URL(`${name}.json`, BASE), "utf8")) as {
      id: string;
      file?: string;
      fallback?: { id: string };
    }[]) {
      const id = row.fallback?.id ?? row.id;
      if (!lensOf(id) || row.id === take.coach.id) continue;
      for (const level of LEVELS) {
        const body = `${row.file ?? bikeFiles.get(row.id) ?? row.id}-${level}`;
        found.set(`${id} ${body}`, [id, body]);
      }
    }
  return [...found.keys()].sort().map((key) => found.get(key) as [string, string]);
};

export const fits = async (): Promise<Record<string, Depths>> => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    out: Record<string, Depths> = {};
  for (const [id, body] of wanted()) {
    const bytes = readFileSync(new URL(`${body}.glb`, BASE)),
      { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, "");
    out[`${id} ${body}`] = fitted(placed(scene, [["position", 3]]).out, id);
  }
  return out;
};
