import { compactPrimitive, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { rows } from "../../src/place/ground/terraces/terrace-heights.ts";
import { walkOf } from "../../src/place/ground/terraces/terrace-walk.ts";
import { append, io } from "./primitives.ts";

const [from, to] = process.argv.slice(2),
  PAVING = "flagstone",
  PLACE = { x: -225.52, y: 460.42, z: 86.3, turn: -0.008690492744756098 };

for (const row of rows) {
  const piece = walkOf(row, PLACE);
  for (const level of ["close", "near", "far"]) {
    const doc = await io.read(`${from}/${row.wall}-${level}.glb`),
      node = doc
        .getRoot()
        .listNodes()
        .find((n) => n.getMesh()),
      mesh = node?.getMesh();
    if (!node || !mesh) throw new Error("no mesh");
    for (const p of mesh.listPrimitives()) if (p.getMaterial()?.getName() !== PAVING) mesh.removePrimitive(p);
    const [paving] = mesh.listPrimitives(),
      before = paving.getIndices()?.getCount() ?? 0;
    append(paving, piece, Uint32Array.from(piece.index), {
      move: node.getWorldTranslation(),
      scale: node.getWorldScale(),
      turn: 0,
    });
    const all = paving.getIndices();
    if (all) paving.setIndices(all.clone().setArray(Uint32Array.from((all.getArray() ?? []).slice(before))));
    compactPrimitive(paving);
    await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
    await io.write(`${to}/${row.file}-${level}.glb`, doc);
    console.log(row.file, level, piece.index.length / 3);
  }
}
