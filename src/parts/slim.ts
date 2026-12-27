// @ts-nocheck
// node src/parts/slim.ts FROM TO CENTIMETRES [far | MATERIAL,MATERIAL] : the same model with as few triangles as its shape needs within so many centimetres.
// "far" may also join faces of different shade and leave out what is smaller than that, for a form that is only seen from far away.
// With names, only those materials change: seen close by, plain stone gets smears of shade on its larger faces, cast figures do not.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [from, to, off, how = ""] = process.argv.slice(2),
  far = how === "far",
  only = far || !how ? null : how.split(","),
  HOW = far ? ["ErrorAbsolute", "Permissive", "Prune"] : ["ErrorAbsolute"],
  ERROR = Number(off) / 100,
  SHADE = 0.02,
  PAINT = 0.05;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder }),
  doc = await io.read(from),
  told = [];
for (const node of doc.getRoot().listNodes())
  for (const part of node.getMesh()?.listPrimitives() ?? []) {
    if (only && !only.includes(part.getMaterial()?.getName())) continue;
    const scale = node.getWorldScale(),
      at = part.getAttribute("POSITION"),
      up = part.getAttribute("NORMAL"),
      tone = part.getAttribute("COLOR_0"),
      n = at.getCount(),
      index = Uint32Array.from(part.getIndices().getArray()),
      corner = new Float32Array(n * 3),
      look = new Float32Array(n * 6),
      v = [];
    for (let k = 0; k < n; k += 1) {
      at.getElement(k, v)
        .slice(0, 3)
        .forEach((o, q) => {
          corner[k * 3 + q] = o * scale[q];
        });
      if (up) look.set(up.getElement(k, v).slice(0, 3), k * 6);
      if (tone) look.set(tone.getElement(k, v).slice(0, 3), k * 6 + 3);
    }
    const [less] = MeshoptSimplifier.simplifyWithAttributes(
      index,
      corner,
      3,
      look,
      6,
      [SHADE, SHADE, SHADE, PAINT, PAINT, PAINT],
      null,
      0,
      ERROR,
      HOW,
    );
    told.push(`${part.getMaterial()?.getName()} ${index.length / 3} -> ${less.length / 3}`);
    if (!less.length) {
      part.dispose();
      continue;
    }
    part.setIndices(doc.createAccessor().setType("SCALAR").setArray(less).setBuffer(doc.getRoot().listBuffers()[0]));
    compactPrimitive(part);
  }
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "high" }));
await io.write(to, doc);
console.log(told.join(", "));
