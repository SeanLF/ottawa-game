import * as THREE from "three";
import {
  rows as contractRows,
  leaves,
  packRows,
  type Row,
  resolve,
  type Thing,
} from "../../base/design/model-part-schema.ts";
import { type StationInput, station, stationKinds, table, variantOf } from "../../base/design/stations.ts";
import { oneDrawing } from "../../base/drawing/free-after-upload.ts";
import { stationShapes } from "../../place/buildings/landmarks/station-parts.ts";
import { dyedMesh } from "./buildings.ts";
import type { Exhibit } from "./layout.ts";
import { centred, type Source, visibleBox } from "./source.ts";

interface Plan {
  input: StationInput;
  label: string;
  variant?: string;
}
const shapes = stationShapes(),
  leafShape = new Map(leaves.map((one) => [one.id, one.shape])),
  templates = new Map<string, THREE.Mesh>(),
  texts = new Map<string, THREE.MeshBasicMaterial>(),
  plans: Plan[] = [
    ...stationKinds.map((kind) => ({
      input: { kind, ...table.kinds[kind] },
      label: table.kinds[kind].label,
      variant: variantOf(table.kinds[kind].seed),
    })),
    ...table.list.map((row) => ({
      input: {
        kind: row.kind,
        width: row.width,
        depth: row.depth,
        bays: row.bays,
        sign: row.sign,
        seed: row.seed,
      },
      label: `${row.name} (${row.kind})`,
      variant: variantOf(row.seed),
    })),
  ],
  made = plans.map((plan) => ({ ...plan, thing: station(plan.input) })),
  pack: Row[] = packRows(
    contractRows,
    made.map((one) => one.thing),
  ),
  byId = new Map(made.map((one) => [one.thing.id, one]));
const template = (shape: string): THREE.Mesh => {
  let found = templates.get(shape);
  if (!found) {
    const geometry = shapes.get(shape);
    if (!geometry) throw new Error(`no station shape ${shape}`);
    found = dyedMesh(geometry);
    templates.set(shape, found);
  }
  return found;
};
type StationSize = { radius: number; wide: number; deep: number; height: number };
const boundsOf = (thing: Thing, variant: string | undefined, seed: number, rows: Row[]): StationSize => {
  const group = new THREE.Group();
  for (const flat of resolve(thing.id, { variant, seed }, rows)) {
    const shape = leafShape.get(flat.leaf);
    if (!shape) throw new Error(`no shape for ${flat.leaf}`);
    const mesh = template(shape).clone();
    mesh.matrixAutoUpdate = false;
    mesh.matrix.fromArray(flat.matrix);
    group.add(mesh);
  }
  const box = visibleBox(group),
    wide = box.max.x - box.min.x,
    deep = box.max.z - box.min.z,
    height = box.max.y - Math.min(0, box.min.y);
  return { radius: Math.max(wide, deep) / 2, wide, deep, height };
};
export const stationSize = (input: StationInput): StationSize => {
  const thing = station(input);
  return boundsOf(thing, variantOf(input.seed), input.seed, packRows(contractRows, [thing]));
};
const sizes = new Map(made.map((plan) => [plan.thing.id, boundsOf(plan.thing, plan.variant, plan.input.seed, pack)]));
const textOf = (text: string): THREE.MeshBasicMaterial => {
  let found = texts.get(text);
  if (!found) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const ink = canvas.getContext("2d")!;
    ink.fillStyle = "#ece7da";
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.fillStyle = "#1c2226";
    ink.font = "700 100px system-ui";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 80);
    const map = oneDrawing(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    found = new THREE.MeshBasicMaterial({ map });
    texts.set(text, found);
  }
  return found;
};
const labelOf = (text: string): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.48), textOf(text));
  mesh.position.set(0, 0, 0.13);
  mesh.name = text;
  return mesh;
};
export const stationSource: Source = {
  name: "station",
  front: -Math.PI / 2,
  list: async () =>
    made.map(
      ({ thing, label, input }): Exhibit => ({
        id: thing.id,
        name: label,
        kind: input.kind,
        group: "O-Train stations",
        source: "station",
        ...sizes.get(thing.id)!,
      }),
    ),
  make: async (id) => {
    const plan = byId.get(id);
    if (!plan) throw new Error(`no station ${id}`);
    const group = new THREE.Group();
    group.name = plan.label;
    for (const flat of resolve(id, { variant: plan.variant, seed: plan.input.seed }, pack)) {
      const shape = leafShape.get(flat.leaf);
      if (!shape) throw new Error(`no shape for ${flat.leaf}`);
      const mesh = template(shape).clone();
      mesh.matrixAutoUpdate = false;
      mesh.matrix.fromArray(flat.matrix);
      if (flat.text) mesh.add(labelOf(flat.text));
      group.add(mesh);
    }
    return centred(group);
  },
};
