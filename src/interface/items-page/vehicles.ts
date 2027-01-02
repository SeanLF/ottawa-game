import * as THREE from "three";
import vehicles from "../../base/contracts/vehicles.json" with { type: "json" };
import { beaconsOf } from "../../base/contracts/vehicles.ts";
import type { Section } from "../../life/public-transport/coach.ts";
import cityKinds from "../../life/public-transport/kinds.json" with { type: "json" };
import { fallbackModel } from "../../life/traffic/detailed-car-rules.ts";
import { lampOfModel } from "../../life/traffic/headlights.ts";
import traffic from "../../life/traffic/traffic.json" with { type: "json" };
import type { Vehicle } from "../../life/traffic/vehicle-renderer.ts";
import { resting } from "../../life/traffic/wheel-parts.ts";
import type { Exhibit } from "./layout.ts";
import { centred, type Source } from "./source.ts";

type Models = Record<string, { mass: number }>;
type BoatKind = "canoe" | "kayak" | "rowing" | "tour" | "police-boat";
type VehiclePlan =
  | { kind: "boat"; name: BoatKind }
  | { kind: "transit"; id: "bendy" | "citybus" | "rail-front" | "rail-mid" | "rail-rear" }
  | { kind: "manifest"; id: string };
const JOINT = 0.6;
const TRAIN = ["rail-front", "rail-mid", "rail-rear"] as const;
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
  kinds = [...Object.keys(models), ...TRAIN].sort(),
  makes = new Map<string, Promise<Vehicle>>();

export const vehiclePlan = (id: string): VehiclePlan | null => {
  if (!id.startsWith("vehicle:")) return null;
  const kind = id.slice("vehicle:".length);
  if ((BOATS as readonly string[]).includes(kind)) return { kind: "boat", name: kind as BoatKind };
  if (kind === "bendy") return { kind: "transit", id: "bendy" };
  if (kind === "bus" || kind === "citybus") return { kind: "transit", id: "citybus" };
  if ((TRAIN as readonly string[]).includes(kind)) return { kind: "transit", id: kind as (typeof TRAIN)[number] };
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

const trainRow = async (kind: string): Promise<Vehicle> => {
  const sections = await fetch("/models/rides/transit.json").then((r) => r.json() as Promise<Section[]>),
    row = sections.find((s) => s.id === kind);
  if (!row) throw new Error(`no train section ${kind}`);
  const long = Math.abs(row.front - row.rear);
  return {
    ...row,
    front: long / 2,
    rear: -long / 2,
    long: long + JOINT,
    wide: cityKinds.train.wide,
  } as unknown as Vehicle;
};
const rowOf = async (kind: string): Promise<Vehicle> => {
  let had = makes.get(kind);
  if (!had) {
    had = (async () => {
      if (kind === "bendy") {
        const { bendy } = await import("../../life/public-transport/articulation.ts");
        return bendy;
      }
      if (kind === "bus" || kind === "citybus") {
        const { busTake } = await import("../../life/public-transport/bus-takeover.ts");
        return busTake.coach;
      }
      if ((TRAIN as readonly string[]).includes(kind)) return trainRow(kind);
      const found = fallbackModel(await listed(), kind);
      if (!found) throw new Error(`no vehicle model ${kind}`);
      return found;
    })();
    makes.set(kind, had);
  }
  return had;
};

const makeBoat = async (kind: BoatKind): Promise<THREE.Object3D> => {
  const { boat } = await import("../../place/nature/water/boats.ts"),
    mesh = boat(kind, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = 1;
  mesh.visible = true;
  return mesh;
};

const makeTrainSection = async (id: string): Promise<THREE.Object3D> => {
  const [sections, { coach }, { blinds }] = await Promise.all([
      fetch("/models/rides/transit.json").then((r) => r.json() as Promise<Section[]>),
      import("../../life/public-transport/coach.ts"),
      import("../../life/public-transport/destination-signs.ts"),
    ]),
    section = sections.find((s) => s.id === id);
  if (!section) throw new Error(`no train section ${id}`);
  const scene = new THREE.Scene(),
    made = await coach(
      scene,
      section,
      blinds(["1\tTrain"]),
      [id === "rail-front" ? section.front : 20, cityKinds.train.long],
      1,
    );
  made.begin();
  made.put(
    new THREE.Matrix4(),
    {
      roll: 0,
      steer: 0,
      door: 0,
      bend: 0,
      brake: 0,
      sign: 0,
      turn: 0,
      seen: 1,
      seed: 0.35,
      load: 0.6,
      mine: false,
      ahead: [0, 0, 1],
    },
    1,
  );
  made.end();
  const group = new THREE.Group();
  for (const child of [...scene.children]) {
    scene.remove(child);
    group.add(child);
  }
  return group;
};
const makeOf = async (id: string): Promise<THREE.Object3D> => {
  const plan = vehiclePlan(id);
  if (!plan) throw new Error(`no vehicle maker ${id}`);
  if (plan.kind === "boat") return makeBoat(plan.name);
  if (plan.kind === "transit" && plan.id.startsWith("rail-")) return centred(await makeTrainSection(plan.id));
  const row = await rowOf(plan.id),
    scene = new THREE.Scene(),
    [{ MeshoptDecoder }, { GLTFLoader }, { garage, packed }, { fineCars }, { coated, coatRow }, { float }] =
      await Promise.all([
        import("three/addons/libs/meshopt_decoder.module.js"),
        import("three/addons/loaders/GLTFLoader.js"),
        import("../../life/traffic/vehicle-renderer.ts"),
        import("../../life/traffic/detailed-cars.ts"),
        import("../../play/police/livery.ts"),
        import("three/tsl"),
      ]),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    yard = await garage(scene, loader, [row], 1, false),
    car = yard.cars;
  car.setColorAt(0, resting());
  car.setVisibleAt(0, true);
  car.visible = true;
  if (!row.fallback) {
    car.removeFromParent();
    return car;
  }
  fineCars(scene, yard, (code, plain, p, n, tone) =>
    coated(plain, coatRow(code, packed), p, n, tone, float(1)),
  ).place();
  const group = new THREE.Group();
  group.add(...scene.children.slice());
  return group;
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
