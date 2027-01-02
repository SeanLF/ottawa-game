import * as THREE from "three";
import artData from "../../../builder/art.json" with { type: "json" };
import { hashText } from "../../base/core/hash-noise.ts";
import { forms, works } from "../../place/street/furniture/construction-works.ts";
import { sculptures } from "../../place/street/furniture/sculptures.ts";
import { statues } from "../../place/street/furniture/statues.ts";
import { buildingRows, buildingSource, dyedMesh, load } from "./buildings.ts";
import type { Exhibit } from "./layout.ts";
import type { Source } from "./source.ts";

interface ArtJsonRow {
  id: string;
  name: string;
  kind: string | null;
  form: string;
  stands: string | null;
}
interface ArtPlan {
  id: string;
  name: string;
  kind: "work" | "shape" | "plain" | "model" | "placed" | "building";
  file: string;
  shape: string;
  radius: number;
  height: number;
}
const PLAIN_STANDS = new Set([
    "hand_cart",
    "table_parasol",
    "bench_rib",
    "asters",
    "sitting_stone",
    "war_1812",
    "hill_iron",
    "hill_green",
    "flame",
  ]),
  ARTS = ["art_loop", "art_stones", "art_sail"],
  STATUES = ["statue_man", "statue_woman", "statue_lapel", "statue_book"],
  ART_ROWS = artData as ArtJsonRow[],
  NORM = (name: string): string =>
    name
      .normalize("NFD")
      .replaceAll(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, " ")
      .trim(),
  BUILDINGS = new Map(buildingRows.map((row) => [row.name, row])),
  BUILDINGS_NORM = new Map(buildingRows.map((row) => [NORM(row.name), row])),
  WORKS = works.filter((work) => work.parts.length > 0),
  WORK_NAMES = new Set(WORKS.map((work) => work.name)),
  WORK_SHAPES = new Set(WORKS.flatMap((work) => work.parts.map(([name]) => String(name)))),
  pick = (list: readonly string[], seed: string): string => list[hashText(seed) % list.length],
  plainShape = (row: ArtJsonRow): string => {
    const kind = (row.kind ?? "").toLowerCase();
    if (kind === "bust") return "bust_chest";
    if (kind === "statue" || kind === "monument" || kind === "memorial" || kind === "war_memorial")
      return pick(STATUES, `${row.id}:${row.name}`);
    return pick(ARTS, `${row.id}:${row.name}`);
  };

const workPlans = (): ArtPlan[] =>
  WORKS.map((work, k) => ({
    id: `art:work:${k}`,
    name: work.name,
    kind: "work",
    file: "",
    shape: String(work.parts[0][0]),
    radius: work.parts.length > 3 ? 8 : 2.5,
    height: 4,
  }));

const shapePlans = (): ArtPlan[] => {
  const keys = [...Object.keys(statues), ...Object.keys(sculptures)].filter(
      (key) => !WORK_SHAPES.has(key) && key !== "credit_board" && key !== "credit_line",
    ),
    statueKeys = new Set(Object.keys(statues));
  return keys.map((key) => ({
    id: `art:shape:${key}`,
    name: key.replaceAll("_", " "),
    kind: "shape" as const,
    file: "",
    shape: key,
    radius: statueKeys.has(key) ? 1.2 : 2.5,
    height: statueKeys.has(key) ? 2.4 : 4,
  }));
};

const rowPlan = (row: ArtJsonRow): ArtPlan | null => {
  if (!row.name || WORK_NAMES.has(row.name)) return null;
  const stand = row.stands,
    building = (stand ? BUILDINGS.get(stand) : undefined) ?? BUILDINGS_NORM.get(NORM(row.name));
  if (building)
    return {
      id: `art:row:${row.id}`,
      name: row.name,
      kind: "building",
      file: building.id,
      shape: "",
      radius: building.r,
      height: building.height,
    };
  if (stand && PLAIN_STANDS.has(stand))
    return {
      id: `art:row:${row.id}`,
      name: row.name,
      kind: "placed",
      file: `kit/placed-${stand}-close`,
      shape: stand,
      radius: 1.5,
      height: 3,
    };
  return {
    id: `art:row:${row.id}`,
    name: row.name,
    kind: "plain",
    file: "",
    shape: plainShape(row),
    radius: 1.5,
    height: 3,
  };
};

const named = (): Set<string> => {
  const names = new Set<string>([...WORK_NAMES, ...buildingRows.map((row) => NORM(row.name))]);
  for (const row of ART_ROWS) if (row.name) names.add(NORM(row.name));
  return names;
};

const buildingPlans = (): ArtPlan[] => {
  const used = new Set(ART_ROWS.flatMap((row) => (row.name && !WORK_NAMES.has(row.name) ? [row.name] : []))),
    out: ArtPlan[] = [];
  for (const building of buildingRows) {
    if (used.has(building.name) || !named().has(building.name)) continue;
    used.add(building.name);
    out.push({
      id: `art:building:${building.id}`,
      name: building.name,
      kind: "building",
      file: building.id,
      shape: "",
      radius: building.r,
      height: building.height,
    });
  }
  return out;
};

export const artPlan = (): ArtPlan[] => [
  ...workPlans(),
  ...shapePlans(),
  ...ART_ROWS.flatMap((row) => {
    const plan = rowPlan(row);
    return plan ? [plan] : [];
  }),
  ...buildingPlans(),
];

const PLAN = artPlan(),
  SHAPES = new Map<string, Promise<{ near: THREE.BufferGeometry }>>(),
  STOCK = new Map<string, THREE.BufferGeometry>();
let FORMS: Map<string, { near: THREE.BufferGeometry }> | null = null;

const shapeOf = async (name: string): Promise<THREE.BufferGeometry> => {
  const had = STOCK.get(name);
  if (had) return had;
  FORMS ??= forms();
  const local = FORMS.get(name);
  if (local) {
    STOCK.set(name, local.near);
    return local.near;
  }
  const fromStatue = (statues as Record<string, (fine: boolean) => THREE.BufferGeometry>)[name];
  if (fromStatue) {
    const g = fromStatue(true);
    STOCK.set(name, g);
    return g;
  }
  const fromSculpture = (sculptures as Record<string, (fine: boolean) => THREE.BufferGeometry>)[name];
  if (fromSculpture) {
    const g = fromSculpture(true);
    STOCK.set(name, g);
    return g;
  }
  let stock = SHAPES.get(name);
  if (!stock) {
    stock = import("../../place/street/furniture/shape-catalogue.ts")
      .then(({ stock: loadStock }) => loadStock())
      .then(({ shapes }) => {
        const shape = shapes.get(name);
        if (!shape) throw new Error(`no art shape ${name}`);
        return shape;
      });
    SHAPES.set(name, stock);
  }
  const g = (await stock).near;
  STOCK.set(name, g);
  return g;
};

const makeOf = async (row: ArtPlan): Promise<THREE.Object3D> => {
  if (row.kind === "building") return buildingSource.make(row.file);
  if (row.kind === "placed") {
    const scene = await load(row.file);
    return scene.clone(true);
  }
  const group = new THREE.Group();
  if (row.kind === "work") {
    const work = WORKS.find((one) => one.name === row.name);
    if (!work) throw new Error(`no work ${row.name}`);
    for (const [name, out = 0, side = 0, up = 0, turn = 0] of work.parts) {
      const mesh = dyedMesh(await shapeOf(String(name)));
      mesh.position.set(out, up, -side);
      mesh.rotation.y = Math.PI / 2 + turn;
      group.add(mesh);
    }
    return group;
  }
  const mesh = dyedMesh(await shapeOf(row.shape));
  if (row.kind === "plain") mesh.rotation.y = Math.PI / 2;
  group.add(mesh);
  return group;
};

export const artSource: Source = {
  name: "art",
  front: -Math.PI / 2,
  list: async () =>
    PLAN.map(
      (row): Exhibit => ({
        id: row.id,
        name: row.name,
        kind: row.kind,
        group: "Monuments and art",
        source: "art",
        radius: row.radius,
        height: row.height,
      }),
    ),
  make: async (id) => {
    const row = PLAN.find((one) => one.id === id);
    if (!row) throw new Error(`no art ${id}`);
    return makeOf(row);
  },
};

export const artPlainCounts = (): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const row of PLAN) if (row.kind === "plain") counts[row.shape] = (counts[row.shape] ?? 0) + 1;
  return counts;
};
