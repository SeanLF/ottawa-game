import * as THREE from "three";
import departments from "../inside/departments.json" with { type: "json" };
import fittings from "../inside/fittings.json" with { type: "json" };
import type { Kit, Stuff } from "../inside/fittings.ts";
import places from "../inside/places.json" with { type: "json" };
import stalls from "../inside/stalls.json" with { type: "json" };
import type { Source } from "./items-source.ts";

type Size = readonly number[];
interface Piece {
  id: string;
  file: string;
}
const GROUP = "Rideau Centre",
  STUFFS: readonly Stuff[] = [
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
  FIT = fittings as Record<string, { size: number[] }>,
  GOODS = stalls.goods as Record<string, { thing?: string; piece?: string; size: number[] }>,
  MADE = "made:",
  models = new Map<string, Promise<THREE.Group>>(),
  spacing = (size: Size, high: number) => ({
    radius: Math.max(0.25, Math.max(...size.slice(0, 2)) / 2),
    height: high,
  }),
  row = (id: string, name: string, size: Size, high: number) => ({
    id,
    name: name.replaceAll("_", " "),
    kind: name,
    group: GROUP,
    source: "inside" as const,
    ...spacing(size, high),
  }),
  fittingsOf = Object.entries(FIT).map(([kind, { size }]) => row(`inside:fitting:${kind}`, kind, size, 1.4)),
  stallsOf = Object.entries(GOODS).map(([kind, { size }]) => row(`inside:stall:${kind}`, kind, size, 3)),
  kitOf = places.kit.map(({ id, size }) => row(`inside:kit:${id}`, id, size, Math.max(1, size[1]))),
  legendOf = Object.values(departments.legend).map(({ id }) => row(`inside:legend:${id}`, id, [1.2, 1.2], 1.5)),
  seen = new Set<string>(),
  unique = [...fittingsOf, ...stallsOf, ...kitOf, ...legendOf].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

const materialOf = (stuff: Stuff): THREE.Material =>
  stuff === "glow"
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: stuff === "glass" ? 0.08 : stuff === "metal" ? 0.38 : 0.78,
        metalness: stuff === "metal" ? 0.6 : 0,
        transparent: stuff === "glass",
        opacity: stuff === "glass" ? 0.35 : 1,
        side: THREE.DoubleSide,
      });

const makeFitting = async (kind: string): Promise<THREE.Object3D> => {
  const [{ fit }, { Mason }] = await Promise.all([import("../inside/fittings.ts"), import("../inside/mason.ts")]),
    size = FIT[kind]?.size ?? [1, 1],
    kit = Object.fromEntries(STUFFS.map((stuff) => [stuff, new Mason()])) as Kit;
  fit(kit, { kind, level: 1, at: [0, 0], turn: 0, wide: size[0], deep: size[1], up: 0, size: [] }, 0);
  const group = new THREE.Group();
  for (const stuff of STUFFS) if (!kit[stuff].empty) group.add(kit[stuff].mesh(materialOf(stuff)));
  if (!group.children.length) throw new Error(`no inside fitting ${kind}`);
  return group;
};

const loadModel = async (url: string): Promise<THREE.Group> => {
  let found = models.get(url);
  if (!found) {
    found = Promise.all([
      import("three/addons/libs/meshopt_decoder.module.js"),
      import("three/addons/loaders/GLTFLoader.js"),
    ]).then(([{ MeshoptDecoder }, { GLTFLoader }]) =>
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(url)
        .then((loaded) => loaded.scene),
    );
    models.set(url, found);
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

const makePiece = async (piece: Piece): Promise<THREE.Object3D> => {
  if (piece.file.startsWith(MADE)) {
    const { made } = await import("../inside/made.ts");
    return made(piece.id);
  }
  return loadModel(piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`);
};

const makeKit = async (id: string): Promise<THREE.Object3D> => {
  const entry = places.kit.find((piece) => piece.id === id);
  if (!entry) throw new Error(`no inside kit ${id}`);
  if (entry.file.startsWith(MADE)) {
    const { made } = await import("../inside/made.ts");
    return made(id);
  }
  return loadModel(entry.file);
};

const makeStall = async (id: string): Promise<THREE.Object3D> => {
  const goods = GOODS[id];
  if (!goods) throw new Error(`no stall ${id}`);
  if (goods.thing) return makeFitting(goods.thing);
  if (goods.piece) return loadModel(`/models/kit/placed-${goods.piece}-near.glb`);
  throw new Error(`no stall maker ${id}`);
};

const makeLegend = async (id: string): Promise<THREE.Object3D> => {
  const piece = await shopPiece(id);
  if (!piece) throw new Error(`no shop piece ${id}`);
  return makePiece(piece);
};

const makeOf = async (id: string): Promise<THREE.Object3D> => {
  const cut = id.indexOf(":", "inside:".length),
    kind = id.slice(0, cut),
    value = id.slice(cut + 1);
  if (kind === "inside:fitting") return makeFitting(value);
  if (kind === "inside:kit") return makeKit(value);
  if (kind === "inside:stall") return makeStall(value);
  if (kind === "inside:legend") return makeLegend(value);
  throw new Error(`no inside maker ${id}`);
};

export const insideSource: Source = {
  name: "inside",
  list: async () => unique,
  make: makeOf,
};
