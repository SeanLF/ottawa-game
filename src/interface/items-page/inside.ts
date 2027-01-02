import * as THREE from "three";
import departments from "../../place/buildings/interiors/departments.json" with { type: "json" };
import fittings from "../../place/buildings/interiors/fittings.json" with { type: "json" };
import type { Kit, Stuff } from "../../place/buildings/interiors/fittings.ts";
import places from "../../place/buildings/interiors/places.json" with { type: "json" };
import stalls from "../../place/buildings/interiors/stalls.json" with { type: "json" };
import { FRONT_EAST, type Source } from "./source.ts";

type Size = readonly number[];
interface Piece {
  id: string;
  file: string;
}
interface LegendRow {
  id: string;
  sort: string;
  with?: [id: string, left: number, ahead: number, turn: number][];
  up?: number;
}
export type InsidePlan =
  | { kind: "fitting"; id: string }
  | { kind: "made"; id: string }
  | { kind: "model"; file: string }
  | { kind: "shop"; id: string }
  | {
      kind: "set";
      base: Exclude<InsidePlan, { kind: "set" }>;
      parts: { plan: Exclude<InsidePlan, { kind: "set" }>; left: number; ahead: number; turn: number; up: number }[];
    };
const STUFFS: readonly Stuff[] = [
    "stone",
    "vault",
    "trim",
    "marble",
    "carpet",
    "wood",
    "metal",
    "cloth",
    "moss",
    "ruby",
    "paint",
    "glow",
    "glass",
    "frost",
  ],
  FIT = fittings as Record<string, unknown> as unknown as Record<string, { size: number[]; sort: string }>,
  GOODS = stalls.goods as Record<string, { thing?: string; piece?: string; size: number[]; sort: string }>,
  LEGEND = departments.legend as unknown as Record<string, LegendRow>,
  MADE = "made:",
  KIT = new Map(places.kit.map((entry) => [entry.id, entry as Piece])),
  models = new Map<string, Promise<THREE.Group>>(),
  spacing = (size: Size, high: number) => ({
    radius: Math.max(0.25, Math.max(...size.slice(0, 2)) / 2),
    height: high,
  }),
  row = (id: string, name: string, size: Size, high: number, group: string) => ({
    id,
    name: name.replaceAll("_", " "),
    kind: name,
    group,
    source: "inside" as const,
    ...spacing(size, high),
  }),
  fittingsOf = Object.entries(FIT)
    .filter(([kind]) => kind !== "space" && !["robe", "robe_red", "robe_sash"].includes(kind))
    .map(([kind, { size, sort }]) => ({
      ...row(`inside:fitting:${kind}`, kind, size, 1.4, sort),
    })),
  stallsOf = Object.entries(GOODS).map(([kind, { size, sort }]) => row(`inside:stall:${kind}`, kind, size, 3, sort)),
  kitOf = places.kit.map(({ id, size, sort }) => row(`inside:kit:${id}`, id, size, Math.max(1, size[1]), sort)),
  legendOf = Object.values(LEGEND).map(({ id, sort }) => row(`inside:legend:${id}`, id, [1.2, 1.2], 1.5, sort)),
  seen = new Set<string>(),
  unique = [...fittingsOf, ...stallsOf, ...kitOf, ...legendOf].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

const kitPlan = (id: string): InsidePlan | null => {
  const entry = KIT.get(id);
  if (!entry) return null;
  return entry.file.startsWith(MADE) ? { kind: "made", id } : { kind: "model", file: entry.file };
};

const piecePlan = (id: string): Exclude<InsidePlan, { kind: "set" }> => {
  const kit = kitPlan(id);
  if (kit && kit.kind !== "set") return kit;
  return { kind: "shop", id };
};

const legendPlan = (id: string): InsidePlan | null => {
  const rows = Object.values(LEGEND).filter((entry) => entry.id === id);
  const first = rows[0];
  if (!first) return null;
  const base = piecePlan(first.id);
  if (!rows.some((entry) => entry.with?.length)) return base;
  const parts = rows.flatMap((entry) =>
    (entry.with ?? []).map(([piece, left, ahead, turn]) => ({
      plan: piecePlan(piece),
      left,
      ahead,
      turn,
      up: entry.up ?? 0,
    })),
  );
  return parts.length ? { kind: "set", base, parts } : base;
};

export const insidePlan = (id: string): InsidePlan | null => {
  const cut = id.indexOf(":", "inside:".length),
    kind = id.slice(0, cut),
    value = id.slice(cut + 1);
  if (kind === "inside:fitting") return FIT[value] ? { kind: "fitting", id: value } : null;
  if (kind === "inside:kit") {
    const plan = kitPlan(value);
    return plan;
  }
  if (kind === "inside:stall") {
    const goods = GOODS[value];
    if (!goods) return null;
    if (goods.thing) return { kind: "fitting", id: goods.thing };
    return goods.piece ? { kind: "model", file: `/models/kit/placed-${goods.piece}-near.glb` } : null;
  }
  if (kind === "inside:legend") return legendPlan(value);
  return null;
};

const makeFitting = async (kind: string): Promise<THREE.Object3D> => {
  const [{ fit }, { Mason }, { dressed }] = await Promise.all([
      import("../../place/buildings/interiors/fittings.ts"),
      import("../../place/buildings/interiors/geometry-builder.ts"),
      import("../../place/buildings/interiors/surfaces.ts"),
    ]),
    size = FIT[kind]?.size ?? [1, 1],
    kit = Object.fromEntries(STUFFS.map((stuff) => [stuff, new Mason()])) as Kit;
  fit(kit, { kind, level: 1, at: [0, 0], turn: 0, wide: size[0], deep: size[1], up: 0, size: [] }, 0);
  const group = new THREE.Group(),
    materials = dressed();
  for (const stuff of STUFFS) {
    if (kit[stuff].empty) continue;
    const mesh = kit[stuff].mesh(materials[stuff]);
    mesh.name = stuff;
    mesh.userData.emitters = kit[stuff].emitters;
    group.add(mesh);
  }
  if (!group.children.length) throw new Error(`no inside fitting ${kind}`);
  return group;
};

const loadModel = async (file: string): Promise<THREE.Group> => {
  let found = models.get(file);
  if (!found) {
    found = Promise.all([
      import("three/addons/libs/meshopt_decoder.module.js"),
      import("three/addons/loaders/GLTFLoader.js"),
    ]).then(([{ MeshoptDecoder }, { GLTFLoader }]) =>
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(file)
        .then((loaded) => loaded.scene),
    );
    models.set(file, found);
  }
  return found;
};

const shopPiece = async (id: string): Promise<Piece | undefined> => {
  const all = await Promise.all([
    ...["index", "winter", "court"].map((name) =>
      fetch(`/models/shop/${name}.json`, { cache: "no-cache" }).then((r) => r.json() as Promise<Piece[]>),
    ),
    fetch("/models/goods/goods.json", { cache: "no-cache" }).then((r) => r.json() as Promise<Piece[]>),
  ]);
  return all.flat().find((piece) => piece.id === id);
};

const makeModel = async (file: string): Promise<THREE.Object3D> => (await loadModel(file)).clone(true);

const makePiece = async (piece: Piece): Promise<THREE.Object3D> => {
  if (piece.file.startsWith(MADE)) {
    const { made } = await import("../../place/buildings/interiors/procedural-pieces.ts");
    return made(piece.id);
  }
  return makeModel(piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`);
};

const makeShop = async (id: string): Promise<THREE.Object3D> => {
  const piece = await shopPiece(id);
  if (!piece) throw new Error(`no shop piece ${id}`);
  return makePiece(piece);
};

const makePlan = async (plan: Exclude<InsidePlan, { kind: "set" }>): Promise<THREE.Object3D> => {
  if (plan.kind === "fitting") return makeFitting(plan.id);
  if (plan.kind === "made") {
    const { made } = await import("../../place/buildings/interiors/procedural-pieces.ts");
    return made(plan.id);
  }
  if (plan.kind === "model") return makeModel(plan.file);
  return makeShop(plan.id);
};

const makeOf = async (id: string): Promise<THREE.Object3D> => {
  const plan = insidePlan(id);
  if (!plan) throw new Error(`no inside maker ${id}`);
  if (plan.kind !== "set") return makePlan(plan);
  const group = new THREE.Group(),
    base = await makePlan(plan.base);
  group.add(base);
  for (const part of plan.parts) {
    const piece = await makePlan(part.plan);
    piece.position.set(part.ahead, part.up, -part.left);
    piece.rotation.y = part.turn;
    group.add(piece);
  }
  return group;
};

export const insideSource: Source = {
  name: "inside",
  front: FRONT_EAST,
  list: async () => unique,
  make: makeOf,
};
