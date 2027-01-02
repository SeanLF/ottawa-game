import { readFileSync } from "node:fs";
import type { Primitive } from "@gltf-transform/core";
import { compactPrimitive, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import parts from "../../src/base/design/module-geometry.json" with { type: "json" };
import { named } from "../../src/base/design/window-grouping.ts";
import told from "./courtyard.json" with { type: "json" };
import { onGlazing } from "./glazing.ts";
import type { Triple } from "./placed.ts";
import { append, fewer, io, type Piece } from "./primitives.ts";

const LEVELS = [
    { level: "close", error: 0, dropped: "" },
    { level: "near", error: 0.02, dropped: "" },
    { level: "2-mid", error: 0.12, dropped: "iron" },
    { level: "far", error: 0.3, dropped: "iron" },
  ] as const,
  [drawn, from, to] = process.argv.slice(2),
  drawing = JSON.parse(readFileSync(drawn, "utf8")) as Record<string, Piece>;

const open = async (level: string) => {
  const doc = await io.read(`${from}/${told.whole}-${level}.glb`),
    node = doc
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh()),
    mesh = node?.getMesh();
  if (!node || !mesh) throw new Error("no mesh");
  const list = mesh.listPrimitives(),
    names = named(
      list.map((p) => ({
        name: p.getMaterial()?.getName() ?? "",
        white: p.getMaterial()?.getBaseColorFactor().slice(0, 3).join() === "1,1,1",
      })),
      parts[told.from as "west-block"],
    );
  return { doc, mesh, list, names, move: node.getWorldTranslation(), scale: node.getWorldScale() };
};
type Model = Awaited<ReturnType<typeof open>>;
const keep = (p: Primitive, { move, scale }: Model, wanted: (corners: Triple[]) => boolean): number => {
  const position = p.getAttribute("POSITION"),
    indices = p.getIndices();
  if (!position || !indices) throw new Error("bare primitive");
  const list = Array.from(indices.getArray() ?? []),
    kept: number[] = [];
  for (let k = 0; k < list.length; k += 3) {
    const three = list.slice(k, k + 3),
      corners = three.map((v) => position.getElement(v, []).map((n, c) => n * scale[c] + move[c]) as Triple);
    if (wanted(corners)) kept.push(...three);
  }
  p.setIndices(indices.clone().setArray(Uint32Array.from(kept)));
  if (kept.length) compactPrimitive(p);
  return kept.length / 3;
};
const write = async ({ doc }: Model, name: string): Promise<void> => {
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${to}/${name}.glb`, doc);
};
const alone = (model: Model, k: number, count: number): void => {
  const { list, names, mesh } = model,
    material = list[k].getMaterial();
  if (!count) mesh.removePrimitive(list[k]);
  else if (material) list[k].setMaterial(material.clone().setName(names[k]));
};

for (const { level, error, dropped } of LEVELS) {
  const glazing = (corners: Triple[]): boolean => corners.every((at) => onGlazing(at, told, told.off[level])),
    whole = await open(level),
    roof = await open(level),
    court = await open(level),
    counts = { kept: 0, roof: 0, court: 0 };
  for (const [k, name] of whole.names.entries()) {
    const glazed = told.glazed.includes(name);
    if (glazed) counts.kept += keep(whole.list[k], whole, (corners) => !glazing(corners));
    const own = glazed ? keep(roof.list[k], roof, glazing) : 0;
    counts.roof += own;
    alone(roof, k, own);
    const piece = name === dropped ? undefined : drawing[name],
      index = piece ? fewer(piece, error) : new Uint32Array(),
      into = court.list[k];
    if (piece && index.length) {
      const before = into.getIndices()?.getCount() ?? 0;
      append(into, piece, index, { ...court, turn: told.turn });
      const all = into.getIndices();
      if (all) into.setIndices(all.clone().setArray(Uint32Array.from((all.getArray() ?? []).slice(before))));
      compactPrimitive(into);
    }
    counts.court += index.length / 3;
    alone(court, k, index.length);
  }
  await write(whole, `${told.open}-${level}`);
  await write(roof, `${told.roof}-${level}`);
  await write(court, `${told.court}-${level}`);
  console.log(level, JSON.stringify(counts));
}
