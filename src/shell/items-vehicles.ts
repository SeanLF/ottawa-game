import cityKinds from "../transit/kinds.json" with { type: "json" };
import * as THREE from "three";
import vehicles from "../contracts/vehicles.json" with { type: "json" };
import { beaconsOf } from "../contracts/vehicles.ts";
import traffic from "../traffic/traffic.json" with { type: "json" };
import { lampOfModel } from "../traffic/headlights.ts";
import { resting } from "../traffic/wheel-parts.ts";
import type { Vehicle } from "../traffic/wheels.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

type Models = Record<string, { mass: number }>;
type BoatKind = "canoe" | "kayak" | "rowing" | "tour" | "police-boat";
type VehiclePlan =
  { kind: "boat"; name: BoatKind } | { kind: "transit"; id: "bendy" | "citybus" } | { kind: "manifest"; id: string };
const BOATS: readonly BoatKind[] = ["canoe", "kayak", "rowing", "tour", "police-boat"],
  LISTS = [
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

export const vehiclePlan = (id: string): VehiclePlan | null => {
  if (!id.startsWith("vehicle:")) return null;
  const kind = id.slice("vehicle:".length);
  if ((BOATS as readonly string[]).includes(kind)) return { kind: "boat", name: kind as BoatKind };
  if (kind === "bendy") return { kind: "transit", id: "bendy" };
  if (kind === "bus" || kind === "citybus") return { kind: "transit", id: "citybus" };
  return kind in models ? { kind: "manifest", id: kind } : null;
};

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
    had = (async () => {
      if (kind === "bendy") {
        const { bendy } = await import("../transit/joint.ts");
        return bendy as unknown as Vehicle;
      }
      if (kind === "bus" || kind === "citybus") {
        const { busTake } = await import("../transit/take.ts");
        return busTake.coach as unknown as Vehicle;
      }
      const found = (await listed()).find((row) => row.id === kind);
      if (!found) throw new Error(`no vehicle model ${kind}`);
      return found;
    })();
    makes.set(kind, had);
  }
  return had;
};

const makeBoat = async (kind: BoatKind): Promise<THREE.Object3D> => {
  const { boat } = await import("../water/boats.ts"),
    mesh = boat(kind, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = 1;
  mesh.visible = true;
  return mesh;
};

const makeOf = async (id: string): Promise<THREE.Object3D> => {
  const plan = vehiclePlan(id);
  if (!plan) throw new Error(`no vehicle maker ${id}`);
  if (plan.kind === "boat") return makeBoat(plan.name);
  const row = await rowOf(plan.id),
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
  car.setColorAt(0, resting() as unknown as THREE.Color);
  car.setVisibleAt(0, true);
  car.visible = true;
  return car;
};

export const vehicleSource: Source = {
  name: "vehicle",
  list: async () =>
    Promise.all(
      kinds.map(async (kind) => {
        const plan = vehiclePlan(`vehicle:${kind}`),
          lamp = lampOfModel(kind),
          row = plan && plan.kind !== "boat" ? await rowOf(plan.id).catch(() => null) : null;
        return {
          ...vehicleOf(kind),
          ...(row && { wide: row.wide, deep: row.long }),
          ...(row &&
            lamp && {
              beam: {
                model: kind,
                lamp,
                front: row.front,
                rear: row.rear,
                wide: row.wide,
                lensShift:
                  plan?.kind === "transit" ? row.front - cityKinds[plan.id === "bendy" ? "bendy" : "bus"].front : 0,
                beacons: row.lamps ?? beaconsOf(kind),
              },
            }),
        };
      }),
    ),
  make: makeOf,
};
