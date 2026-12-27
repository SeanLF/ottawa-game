// @ts-nocheck
import { getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";
import { statSync } from "node:fs";
const [src, out] = process.argv.slice(2),
  name = src.split("/").pop().replace(".glb", "");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, S.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const parts = (d) =>
    d
      .getRoot()
      .listMeshes()
      .flatMap((m) => m.listPrimitives()),
  count = (d) => parts(d).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
const say = [name];
const small = src.includes("/kit/");
for (const [tag, goal, most] of small
  ? [
      ["near", 1800, 0.012],
      ["far", 160, 0.09],
    ]
  : [
      ["close", Infinity, 0],
      ["near", 100, 0.1],
      ["far", 26000, 0.9],
    ]) {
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
      const at = p.getAttribute("POSITION").getArray(),
        index = new Uint32Array(p.getIndices().getArray()),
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
      if (list.length) p.getIndices().setArray(new Uint32Array(list));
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
