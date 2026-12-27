// @ts-nocheck
/**
 * A lighter form of every heavy landmark, for 70 to 260 m with low detail: node tools/middle.ts <models folder> <out folder> [error in metres]
 * Then `"mid": true` goes to these in index.json. Single stones lose their own colour: with it hardly a corner can go (2.96 M triangles to 2.2 M, without it to 0.83 M).
 * It takes the -near model, keeps its parts and their order (the names of the parts go by it) and writes -mid.glb.
 */
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [from, to, error = "0.25"] = process.argv.slice(2),
  HEAVY = 90_000,
  TINT = 0.02;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
for (const { file } of JSON.parse(readFileSync(`${from}/index.json`, "utf8"))) {
  const doc = await io.read(`${from}/${file}-near.glb`),
    [node] = doc
      .getRoot()
      .listNodes()
      .filter((n) => n.getMesh()),
    parts = node.getMesh().listPrimitives(),
    scale = node.getWorldScale();
  const count = () => parts.reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0),
    before = count();
  if (before < HEAVY) {
    console.log(file, before, "light enough");
    continue;
  }
  for (const p of parts) {
    const at = p.getAttribute("POSITION"),
      tint = p.getAttribute("COLOR_0"),
      n = at.getCount(),
      xyz = new Float32Array(n * 3),
      rgb = new Float32Array(n * 3),
      one = [];
    for (let k = 0; k < n; k += 1) {
      at.getElement(k, one);
      for (let c = 0; c < 3; c += 1) xyz[k * 3 + c] = one[c] * scale[c];
      if (tint) {
        tint.getElement(k, one);
        for (let c = 0; c < 3; c += 1) rgb[k * 3 + c] = one[c];
      }
    }
    const [list] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(p.getIndices().getArray()),
      xyz,
      3,
      rgb,
      3,
      [TINT, TINT, TINT],
      null,
      0,
      Number(error),
      ["ErrorAbsolute", "Permissive", "Prune"],
    );
    if (!list.length) continue;
    p.setIndices(doc.createAccessor().setType("SCALAR").setArray(list).setBuffer(at.getBuffer()));
    compactPrimitive(p);
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${to}/${file}-mid.glb`, doc);
  console.log(file, before, "->", count());
}
