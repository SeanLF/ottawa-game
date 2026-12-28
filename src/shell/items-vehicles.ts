import * as THREE from "three";
import vehicles from "../contracts/vehicles.json" with { type: "json" };
import traffic from "../traffic/traffic.json" with { type: "json" };
import type { Vehicle } from "../traffic/wheels.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

type Models = Record<string, { mass: number }>;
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
  ],
  models = vehicles.models as Models,
  massOf = (kind: string): number => {
    if (kind in models) return models[kind].mass;
    if (kind in vehicles.riders) {
      const value = vehicles.riders[kind as keyof typeof vehicles.riders];
      return typeof value === "number" ? value : models[value].mass;
    }
    for (const section of Object.values(traffic))
      if (section && typeof section === "object" && "kinds" in section) {
        const kinds = section.kinds as Record<string, number> | undefined;
        if (kinds && kind in kinds) return 1000;
      }
    return 1000;
  },
  sizeOf = (mass: number): [height: number, radius: number] => {
    const height = mass < 200 ? 1.4 : mass < 2000 ? 1.8 : mass < 10000 ? 3 : 4.2;
    return [height, height * 0.6];
  },
  vehicleOf = (kind: string): Exhibit => {
    const [height, radius] = sizeOf(massOf(kind));
    return {
      id: `vehicle:${kind}`,
      name: kind.replaceAll("-", " "),
      kind,
      group: "Vehicles",
      source: "vehicle",
      height,
      radius,
    };
  },
  kinds = Object.keys(models).sort(),
  makes = new Map<string, Promise<Vehicle>>();

const listed = (): Promise<Vehicle[]> =>
  ((globalThis as { __itemVehicles?: Promise<Vehicle[]> }).__itemVehicles ??= Promise.all(
    LISTS.map(async (name) => {
      const r = await fetch(`/models/rides/${name}.json?3`);
      if (!r.ok) throw new Error(`${name}.json ${r.status}`);
      return r.json() as Promise<Vehicle[]>;
    }),
  ).then((all) => all.flat()));

const rowOf = async (kind: string): Promise<Vehicle> => {
  let had = makes.get(kind);
  if (!had) {
    had = listed().then((rows) => {
      const found = rows.find((row) => row.id === kind);
      if (!found) throw new Error(`no vehicle model ${kind}`);
      return found;
    });
    makes.set(kind, had);
  }
  return had;
};

const makeOf = async (id: string): Promise<THREE.Object3D> => {
  const kind = id.slice("vehicle:".length),
    row = await rowOf(kind),
    scene = new THREE.Scene(),
    [{ MeshoptDecoder }, { GLTFLoader }, { garage }] = await Promise.all([
      import("three/addons/libs/meshopt_decoder.module.js"),
      import("three/addons/loaders/GLTFLoader.js"),
      import("../traffic/wheels.ts"),
    ]),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    yard = await garage(scene, loader, [row], 1, false),
    car = yard.cars;
  car.removeFromParent();
  car.setVisibleAt(0, true);
  car.visible = true;
  return car;
};

export const vehicleSource: Source = {
  name: "vehicle",
  list: async () => kinds.map(vehicleOf),
  make: makeOf,
};
