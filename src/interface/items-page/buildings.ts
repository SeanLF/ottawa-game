import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelOf } from "../../base/asset-loading/binary.ts";
import { levelsOf, marks, startsOf } from "../../place/buildings/building-models/landmark-marks.ts";
import { type Level, loadLevel } from "../../place/buildings/building-models/landmark-model.ts";
import { rows as parts, standsIn } from "../../place/buildings/building-models/landmark-parts.ts";
import kinds from "../../place/buildings/petrol-stations/kinds.json" with { type: "json" };
import sitesData from "../../place/buildings/petrol-stations/sites.json" with { type: "json" };
import { layout, shape } from "../../place/buildings/petrol-stations/station-layout.ts";
import type { Site } from "../../place/buildings/petrol-stations/station-sites.ts";
import rows from "../app/building-lookup.json" with { type: "json" };
import type { Exhibit } from "./layout.ts";
import type { Source } from "./source.ts";

interface BuildingRow {
  id: string;
  name: string;
  kind: "glb" | "placed" | "gas";
  file: string;
  source: string;
  levels: Level[];
  turn: number;
  square?: number;
  box?: [number, number, number, number, number, number];
  r: number;
  height: number;
}

const LOOSE = new Set(["gas_deck", "gas_pumps", "gas_panels", "gas_sign", "gas_front"]),
  ICON = new Map<string, Promise<THREE.Group>>(),
  SHELL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }),
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export const looseGas = (kind: { looks: readonly { parts: readonly (readonly unknown[])[] }[] }): boolean =>
  kind.looks.some((look) => look.parts.some((part) => LOOSE.has(String(part[0]).split("@")[0])));

export const dyedMesh = (geometry: THREE.BufferGeometry, material = SHELL): THREE.Mesh => {
  const own = geometry.clone(),
    dye = own.getAttribute("dye");
  if (dye && !own.getAttribute("color")) {
    const color = new Float32Array(dye.count * 3);
    for (let k = 0; k < dye.count; k += 1) {
      color[k * 3] = dye.getX(k);
      color[k * 3 + 1] = dye.getY(k);
      color[k * 3 + 2] = dye.getZ(k);
    }
    own.setAttribute("color", new THREE.BufferAttribute(color, 3));
    own.deleteAttribute("dye");
  }
  const mesh = new THREE.Mesh(own, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

export const load = (file: string): Promise<THREE.Group> => {
  let found = ICON.get(file);
  if (!found) {
    found = Promise.resolve(modelOf(loader, `/models/${file}.glb`)).then(
      (gltf) => (gltf as { scene: THREE.Group }).scene,
    );
    ICON.set(file, found);
  }
  return found;
};

const gasStation = async (): Promise<THREE.Group> => {
  const site = (sitesData as unknown as Site[])[0],
    row = kinds.gas as unknown as Parameters<typeof layout>[1],
    stands = layout(site, row),
    group = new THREE.Group();
  group.name = "Gas station";
  for (const stand of stands) {
    const [x, y] = stand.at,
      cos = Math.cos(stand.face),
      sin = Math.sin(stand.face);
    for (const [name, out = 0, side = 0, up = 0, turn = 0] of stand.parts) {
      const mesh = dyedMesh(shape(String(name), true, row));
      mesh.position.set(x + cos * out - sin * side, up, -(y + sin * out + cos * side));
      mesh.rotation.y = stand.face + Math.PI / 2 + turn;
      group.add(mesh);
    }
  }
  return group;
};

export const levelOf = (row: Pick<BuildingRow, "levels">): Level => (row.levels.includes("close") ? "close" : "near");

export const standsOn = (lowest: number): number => (lowest > 1 ? lowest : 0);
export const sizeOf = ({
  r,
  height,
  box,
}: Pick<BuildingRow, "r" | "height" | "box">): Pick<Exhibit, "radius" | "height" | "wide" | "deep"> =>
  box
    ? {
        radius: Math.max(box[0], box[1]) / 2,
        wide: box[0],
        deep: box[1],
        height: Math.max(1, box[2] + box[5] - standsOn(box[5])),
      }
    : { radius: r, height };

const centered = (object: THREE.Object3D, { box, square = 0 }: Pick<BuildingRow, "box" | "square">): THREE.Group => {
  const group = new THREE.Group(),
    turned = new THREE.Group().add(object);
  turned.rotation.y = THREE.MathUtils.degToRad(square);
  if (box) {
    turned.position.set(-box[3], 0, -box[4]);
    group.userData.foot = standsOn(box[5]);
  }
  group.add(turned);
  return group;
};

let known: Promise<Map<string, Level[]>> | undefined;
const makeOf = async (row: BuildingRow): Promise<THREE.Object3D> => {
  if (row.kind === "gas") return gasStation();
  if (row.kind === "placed") return centered((await load(row.file)).clone(true), row);
  known ??= marks().then((all) => new Map(all.map((mark) => [mark.file, levelsOf(mark)])));
  const levels = (await known).get(row.source) ?? [levelOf(row)],
    year = new Date().getFullYear(),
    files = [row.source, ...parts.filter((part) => part.of === row.source && standsIn(part, year)).map((p) => p.file)],
    whole = async (level: Level) => {
      const models = await Promise.all(files.map((file) => loadLevel(file, level)));
      return centered(new THREE.Group().add(...models.map(({ group }) => group)), row);
    },
    made = await whole(levelOf(row));
  made.userData.simpler = startsOf(levels)
    .filter(({ level, from }) => from > 0 && level !== levelOf(row))
    .map(({ level, from }) => ({ from, make: () => whole(level) }));
  return made;
};

export const buildingRows = rows as BuildingRow[];

export const buildingSource: Source = {
  name: "building",
  list: async () =>
    buildingRows.map(
      (row): Exhibit => ({
        id: row.id,
        name: row.name,
        kind: row.kind,
        group: "Buildings",
        source: "building",
        ...sizeOf(row),
      }),
    ),
  make: async (id) => {
    const row = buildingRows.find((one) => one.id === id);
    if (!row) throw new Error(`no building ${id}`);
    return makeOf(row);
  },
};
