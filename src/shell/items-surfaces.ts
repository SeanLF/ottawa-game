import * as THREE from "three";
import { float, positionWorld } from "three/tsl";
import looks from "../contracts/material-looks.json" with { type: "json" };
import patterns from "../contracts/paving-patterns.json" with { type: "json" };
import { iceLook } from "../draw/blocks/ice.ts";
import { named } from "../draw/blocks/named.ts";
import { Surface } from "../draw/blocks/surface.ts";
import type { MaterialName } from "../contracts/material-looks.ts";
import surfaces from "../inside/surfaces.json" with { type: "json" };
import type { Role } from "../inside/surface-rows.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

type LookRow = { kind: string; [key: string]: unknown };
const TABLE = looks as Record<string, LookRow>,
  keysOf = (kind: string): string[] => Object.keys(TABLE).filter((key) => TABLE[key].kind === kind),
  FLOOR = new THREE.BoxGeometry(3, 0.08, 3),
  WALL = new THREE.BoxGeometry(2, 2, 0.08);

const fill = (geometry: THREE.BufferGeometry, name: string, size: number, value: number) => {
  const count = geometry.attributes.position.count;
  geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size).fill(value), size));
  return geometry;
};
const coloured = (geometry: THREE.BufferGeometry, size = 3) => fill(geometry, "color", size, 1);
const walled = (geometry: THREE.BufferGeometry) => {
  for (const [name, size] of [
    ["who", 4],
    ["how", 4],
    ["foot", 2],
    ["mid", 2],
  ] as const)
    fill(geometry, name, size, 0);
  return geometry;
};
const pairWith = (key: string, material: THREE.Material, size = 3) => {
  const floor = new THREE.Mesh(size === 3 ? coloured(FLOOR) : walled(coloured(FLOOR)), material),
    wall = new THREE.Mesh(size === 3 ? coloured(WALL) : walled(coloured(WALL)), material);
  floor.position.set(0, 0.04, 0.8);
  wall.position.set(0, 1, -0.7);
  const group = new THREE.Group();
  group.name = key;
  group.add(floor, wall);
  return group;
};

const toldTexture = (rgba: [number, number, number, number]) => {
  const texture = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, needsUpdate: true });
  return texture;
};
const grassMaterial = () => {
  const material = named(
    "ground",
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }),
  ) as THREE.MeshStandardMaterial;
  material.userData.told = {
    air: { value: toldTexture([128, 128, 128, 255]) },
    drive: { value: toldTexture([0, 255, 0, 255]) },
    pave: { value: toldTexture([0, 0, 0, 255]) },
    mask: { value: toldTexture([0, 0, 0, 255]) },
    kerb: { value: 1 },
  };
  return material;
};
const iceMaterial = () =>
  new Surface(
    "ice",
    () => {
      const ice = iceLook(positionWorld.xz, float(-1));
      return { look: "ice", pixel: ice.colour, rough: ice.rough };
    },
    THREE.DoubleSide,
  );

const materialFor = (key: string): THREE.Material => {
  const kind = TABLE[key]?.kind;
  if (kind === "paving") return named(key as MaterialName, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  if (kind === "house") return named(key as MaterialName, new THREE.MeshStandardMaterial({ vertexColors: true }));
  if (kind === "road") return named(key as MaterialName, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  if (kind === "water") return named(key as MaterialName, new THREE.MeshStandardMaterial({ roughness: 0.06 }));
  if (kind === "brick" || kind === "roof")
    return named(key as MaterialName, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  return named(key as MaterialName, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
};

const INSIDE = Object.keys(surfaces) as Role[];
const entries = (): {
  id: string;
  name: string;
  kind: string;
  make: () => THREE.Object3D | Promise<THREE.Object3D>;
}[] => [
  ...Object.keys(patterns).map((pattern) => {
    const key = `paving ${pattern}`;
    return { id: `surface:paving:${pattern}`, name: key, kind: key, make: () => pairWith(key, materialFor(key)) };
  }),
  ...[...keysOf("road"), ...keysOf("water")].map((key) => ({
    id: `surface:look:${key}`,
    name: key,
    kind: key,
    make: () => pairWith(key, materialFor(key)),
  })),
  ...keysOf("house").map((key) => ({
    id: `surface:house:${key}`,
    name: key,
    kind: key,
    make: () => pairWith(key, materialFor(key)),
  })),
  ...[...keysOf("brick"), ...keysOf("roof")].map((key) => ({
    id: `surface:shell:${key}`,
    name: key,
    kind: key,
    make: () => pairWith(key, materialFor(key), 4),
  })),
  { id: "surface:grass", name: "grass", kind: "grass", make: () => pairWith("surface:grass", grassMaterial()) },
  {
    id: "surface:snow",
    name: "snow",
    kind: "snow",
    make: () => pairWith("surface:snow", new Surface("snow", () => ({ look: "snow" }), THREE.DoubleSide)),
  },
  { id: "surface:ice", name: "ice", kind: "ice", make: () => pairWith("surface:ice", iceMaterial()) },
  ...INSIDE.map((role) => ({
    id: `surface:inside:${role}`,
    name: `inside ${role}`,
    kind: role,
    make: async () => {
      const { dressed } = await import("../inside/surfaces.ts");
      return pairWith(`inside ${role}`, dressed()[role]);
    },
  })),
];

const built = entries();
const makers = new Map(built.map(({ id, make }) => [id, make]));

export const surfaceSource: Source = {
  name: "surface",
  list: async (): Promise<Exhibit[]> =>
    built.map(({ id, name, kind }) => ({
      id,
      name,
      kind,
      group: "Surfaces",
      source: "surface",
      radius: 2.6,
      height: 2.2,
    })),
  make: async (id) => {
    const make = makers.get(id);
    if (!make) throw new Error(`no surface ${id}`);
    return make();
  },
};
