import * as THREE from "three";
import { station, stationKinds, table, variantOf, type StationInput } from "../design/stations.ts";
import { leaves, packRows, resolve, rows as contractRows, type Row } from "../design/things.ts";
import { oneDrawing } from "../draw/onecopy.ts";
import { stationShapes } from "../parts/station-kit.ts";
import { dyedMesh } from "./items-buildings.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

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
        radius: Math.max(input.width, input.depth) / 2,
        height: 5.6,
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
    return group;
  },
};
