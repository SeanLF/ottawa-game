// @ts-nocheck
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(),
    [name, goal] = node.getName().split("@");
  if (!mesh || !goal) continue;
  for (const p of mesh.listPrimitives()) {
    const [list] = MeshoptSimplifier.simplify(
      new Uint32Array(p.getIndices().getArray()),
      p.getAttribute("POSITION").getArray(),
      3,
      Number(goal) * 3,
      0.03,
      ["Prune"],
    );
    console.log(src.split("/").pop(), name, p.getIndices().getCount() / 3, ">", list.length / 3);
    p.getIndices().setArray(new Uint32Array(list));
  }
  node.setName(name);
}
await doc.transform(prune({ keepAttributes: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(out, doc);
