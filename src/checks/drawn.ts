import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import type { Mesh, Placing } from "../base/core/hull-slicing.ts";
import type { Kind } from "../base/design/item-kind.ts";
import { io, shellOf } from "../life/people/gltf-source.ts";
import { siteShapes } from "../place/buildings/petrol-stations/index.ts";
import { fountainShapes } from "../place/street/fountains/fountain-shapes.ts";
import { forms } from "../place/street/furniture/construction-works.ts";
import { meshesOf } from "../place/street/furniture/item-meshes.ts";
import { type Stock, stockLists } from "../place/street/furniture/shape-catalogue.ts";

export type Drawn = [Mesh, Placing][];
const KIT = new URL("../../builder/page/models/kit/", import.meta.url);
export const stocked = (): Stock | null => {
  const list = stockLists.map((name) => new URL(name, KIT)).find((file) => existsSync(file));
  return list ? JSON.parse(readFileSync(list, "utf8")) : null;
};
const AS_MADE: Placing = { out: 0, side: 0, up: 0, turn: 0, size: 1 };
const packed = async (file: URL): Promise<[string, BufferGeometry][]> =>
  (await io.read(fileURLToPath(file)))
    .getRoot()
    .listNodes()
    .flatMap((node): [string, BufferGeometry][] => {
      const mesh = node.getMesh(),
        name = node.getName();
      if (!mesh || !name.endsWith("-near")) return [];
      const at: number[] = [],
        place = new Matrix4().fromArray(node.getWorldMatrix()),
        spot = new Vector3();
      for (const shape of mesh.listPrimitives()) {
        const from = shape.getAttribute("POSITION"),
          index = shape.getIndices();
        if (!from || !index) continue;
        for (let k = 0; k < index.getCount(); k += 1)
          at.push(
            ...spot
              .fromArray(from.getElement(index.getScalar(k), []))
              .applyMatrix4(place)
              .toArray(),
          );
      }
      return [
        [
          name.slice(0, -5),
          new BufferGeometry().setAttribute("position", new BufferAttribute(Float32Array.from(at), 3)),
        ],
      ];
    });
export const shapesIn = async (pack: string): Promise<Map<string, BufferGeometry>> =>
  new Map([
    ...(await packed(new URL(pack, KIT))),
    ...[...forms(), ...siteShapes(), ...fountainShapes()].map(([name, { near }]): [string, BufferGeometry] => [
      name,
      near,
    ]),
  ]);
export const looksOf = ({ looks }: Pick<Kind, "looks">, shapes: ReadonlyMap<string, BufferGeometry>): Drawn[] =>
  looks.map(({ parts }) =>
    meshesOf(
      parts.map(([shape, out = 0, side = 0, up = 0, turn = 0]) => [shape, out, side, up, turn] as const),
      (name) => shapes.get(name),
    ),
  );
export const placedIn = async (name: string, level: string): Promise<Drawn | null> => {
  const file = new URL(`placed-${name}-${level}.glb`, KIT);
  if (!existsSync(file)) return null;
  const { at, index } = await shellOf(fileURLToPath(file));
  return [[{ at, index }, AS_MADE]];
};
