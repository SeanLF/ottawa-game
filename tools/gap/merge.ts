import { readFileSync } from "node:fs";
import type { Primitive } from "@gltf-transform/core";
import { compactPrimitive, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import parts from "../../src/base/design/module-geometry.json" with { type: "json" };
import { named } from "../../src/base/design/window-grouping.ts";
import { inSlot, type Slots } from "./cut.ts";
import type { Triple } from "./placed.ts";
import { append, fewer, io, type Piece } from "./primitives.ts";

const LEVELS = [
  { level: "close", error: 0, dropped: "" },
  { level: "near", error: 0.02, dropped: "" },
  { level: "2-mid", error: 0.12, dropped: "" },
  { level: "far", error: 0.3, dropped: "iron" },
];
type Drawing = Record<string, Piece>;
interface Told extends Partial<Slots> {
  from: string;
  to: string;
  turn: number;
  levels?: Record<string, string>;
}
const [rule, drawn, folder] = process.argv.slice(2),
  told: Told = JSON.parse(readFileSync(rule, "utf8")),
  drawing = JSON.parse(readFileSync(drawn, "utf8")),
  pieceOf = (level: string): Drawing => (told.levels ? drawing[told.levels[level]] : drawing);
const without = (p: Primitive, move: number[], scale: number[], slots: Slots): number => {
  const position = p.getAttribute("POSITION"),
    indices = p.getIndices(),
    list = indices?.getArray();
  if (!position || !indices || !list) throw new Error("bare primitive");
  const kept: number[] = [],
    one: number[] = [];
  for (let k = 0; k < list.length; k += 3) {
    const middle: Triple = [0, 0, 0];
    for (let c = 0; c < 3; c += 1) {
      position.getElement(list[k + c], one);
      for (let q = 0; q < 3; q += 1) middle[q] += (one[q] * scale[q] + move[q]) / 3;
    }
    if (!inSlot(middle, slots)) kept.push(list[k], list[k + 1], list[k + 2]);
  }
  if (kept.length < list.length) p.setIndices(indices.clone().setArray(Uint32Array.from(kept)));
  return (list.length - kept.length) / 3;
};

for (const { level, error, dropped } of LEVELS) {
  const doc = await io.read(`${folder}/${told.from}-${level}.glb`),
    node = doc
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh()),
    list = node?.getMesh()?.listPrimitives();
  if (!node || !list) throw new Error("no mesh");
  const names = named(
    list.map((p) => ({
      name: p.getMaterial()?.getName() ?? "",
      white: p.getMaterial()?.getBaseColorFactor().slice(0, 3).join() === "1,1,1",
    })),
    (parts as Record<string, string[]>)[told.from],
  );
  let added = 0,
    gone = 0;
  const { turn, slots, cut } = told;
  if (slots && cut)
    for (const p of list) {
      gone += without(p, node.getWorldTranslation(), node.getWorldScale(), { turn, slots, cut });
      if (p.getIndices()?.getCount()) compactPrimitive(p);
    }
  for (const [slot, more] of Object.entries(pieceOf(level))) {
    if (slot === dropped) continue;
    const into = list[names.indexOf(slot)];
    if (!into) throw new Error(`no primitive for ${slot}`);
    const index = fewer(more, told.levels ? 0 : error);
    added += index.length / 3;
    append(into, more, index, { move: node.getWorldTranslation(), scale: node.getWorldScale(), turn });
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const to = `${folder}/${told.to}-${level}.glb`;
  await io.write(to, doc);
  console.log(level, "cut", gone, "added", added, "->", to);
}
