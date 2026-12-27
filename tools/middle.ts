import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [from, to, error = "0.25"] = process.argv.slice(2),
  HEAVY = 90_000,
  TINT = 0.02;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
(MeshoptSimplifier as typeof MeshoptSimplifier & { useExperimentalFeatures: boolean }).useExperimentalFeatures = true;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
for (const { file } of JSON.parse(readFileSync(`${from}/index.json`, "utf8"))) {
  const doc = await io.read(`${from}/${file}-near.glb`),
    [node] = doc
      .getRoot()
      .listNodes()
      .filter((n) => n.getMesh()),
    mesh = node.getMesh();
  if (!mesh) throw new Error("no mesh");
  const parts = mesh.listPrimitives(),
    scale = node.getWorldScale();
  const count = () =>
      parts.reduce((sum, p) => {
        const indices = p.getIndices();
        if (!indices) throw new Error("no indices");
        return sum + indices.getCount() / 3;
      }, 0),
    before = count();
  if (before < HEAVY) {
    console.log(file, before, "light enough");
    continue;
  }
  for (const p of parts) {
    const at = p.getAttribute("POSITION"),
      tint = p.getAttribute("COLOR_0");
    if (!at) throw new Error("no position");
    const n = at.getCount(),
      xyz = new Float32Array(n * 3),
      rgb = new Float32Array(n * 3),
      one: number[] = [];
    for (let k = 0; k < n; k += 1) {
      at.getElement(k, one);
      for (let c = 0; c < 3; c += 1) xyz[k * 3 + c] = one[c] * scale[c];
      if (tint) {
        tint.getElement(k, one);
        for (let c = 0; c < 3; c += 1) rgb[k * 3 + c] = one[c];
      }
    }
    const indices = p.getIndices();
    if (!indices) throw new Error("no indices");
    const indexArray = indices.getArray();
    if (!indexArray) throw new Error("no indices array");
    const [list] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(indexArray),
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
    p.setIndices(
      doc
        .createAccessor()
        .setType("SCALAR")
        .setArray(list as Uint32Array<ArrayBuffer>)
        .setBuffer(at.getBuffer()),
    );
    compactPrimitive(p);
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${to}/${file}-mid.glb`, doc);
  console.log(file, before, "->", count());
}
