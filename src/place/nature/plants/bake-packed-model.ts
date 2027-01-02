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
    const indices = p.getIndices();
    if (!indices) throw new Error("no indices");
    const indicesArray = indices.getArray();
    if (!indicesArray) throw new Error("no indices array");
    const position = p.getAttribute("POSITION");
    if (!position) throw new Error("no position");
    const positionArray = position.getArray();
    if (!(positionArray instanceof Float32Array)) throw new Error("no positions");
    const [list] = MeshoptSimplifier.simplify(new Uint32Array(indicesArray), positionArray, 3, Number(goal) * 3, 0.03, [
      "Prune",
    ]);
    console.log(src.split("/").pop(), name, indices.getCount() / 3, ">", list.length / 3);
    indices.setArray(new Uint32Array(list));
  }
  node.setName(name);
}
await doc.transform(prune({ keepAttributes: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(out, doc);
