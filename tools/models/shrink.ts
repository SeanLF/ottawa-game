import { statSync } from "node:fs";
import { type Document, getBounds, type Mesh, NodeIO, type Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";

const [src, out] = process.argv.slice(2),
  last = src.split("/").pop();
if (!last) throw new Error("no last");
const name = last.replace(".glb", "");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, S.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const parts = (d: Document) =>
    d
      .getRoot()
      .listMeshes()
      .flatMap((m: Mesh) => m.listPrimitives()),
  count = (d: Document) =>
    parts(d).reduce((n, p: Primitive) => {
      const indices = p.getIndices();
      if (!indices) throw new Error("no indices");
      return n + indices.getCount() / 3;
    }, 0);
const say = [name];
const small = src.includes("/kit/");
const sizes: [string, number, number][] = small
  ? [
      ["near", 1800, 0.012],
      ["far", 160, 0.09],
    ]
  : [
      ["close", Infinity, 0],
      ["near", 100, 0.1],
      ["far", 26000, 0.9],
    ];
for (const [tag, goal, most] of sizes) {
  const doc = await io.read(src),
    before = count(doc);
  const box = getBounds(doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]),
    error =
      tag === "near" && !small ? Math.min(most, Math.hypot(...box.max.map((v, k) => v - box.min[k])) * 0.001) : most;
  for (const p of parts(doc)) {
    p.setAttribute("TANGENT", null);
    p.setAttribute("TEXCOORD_0", null);
    if (tag === "near" && !small) p.setAttribute("NORMAL", null);
  }
  await doc.transform(weld());
  if (goal < Infinity)
    for (const p of parts(doc)) {
      const positions = p.getAttribute("POSITION");
      if (!positions) throw new Error("no positions");
      const at = positions.getArray();
      if (!at) throw new Error("no positions array");
      if (!(at instanceof Float32Array)) throw new Error("no float array");
      const attributes = p.getIndices();
      if (!attributes) throw new Error("no indices");
      const array = attributes.getArray();
      if (!array) throw new Error("no indices array");
      const index = new Uint32Array(array),
        want = Math.max(small ? 12 : 600, Math.floor(((index.length / 3) * goal) / before)) * 3;
      let [list] = S.simplify(
        index,
        at,
        3,
        Math.min(want, index.length),
        error,
        tag === "near" && !small ? ["ErrorAbsolute"] : ["ErrorAbsolute", "Prune"],
      );
      if (tag === "far" && list.length > want * 1.6) [list] = S.simplifySloppy(index, at, 3, null, want, 0.05);
      if (list.length) attributes.setArray(new Uint32Array(list));
      else p.dispose();
    }
  await doc.transform(
    prune({ keepAttributes: true }),
    dedup({ keepUniqueNames: true }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  await io.write(`${out}/${name}-${tag}.glb`, doc);
  say.push(
    tag,
    `${Math.round(before / 1000)}k > ${Math.round(count(doc) / 1000)}k`,
    (statSync(`${out}/${name}-${tag}.glb`).size / 1e6).toFixed(1),
    "MB",
  );
}
console.log(say.join(" "));
