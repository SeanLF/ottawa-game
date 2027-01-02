import { readFileSync, writeFileSync } from "node:fs";
import { Document, type GLTF, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, getBounds, meshopt, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import type { BufferGeometry } from "three";

interface PieceDone {
  skins: Record<string, BufferGeometry>;
  size: number[];
  tris: number;
}
interface ShopPiece {
  against: string;
  for: string[];
  both?: boolean;
  make: () => { done: () => PieceDone };
}
interface PieceSource {
  pieces: Record<string, ShopPiece>;
}
const ROUGHNESS: Record<string, number> = { paint: 0.72, wood: 0.62, glass: 0.06 };
const [raw, out, from = "pieces"] = process.argv.slice(2),
  { pieces }: PieceSource = await import(`./${from}.ts`),
  index = [],
  credits = [],
  oak = readFileSync(new URL("./oak.webp", import.meta.url));
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const tidy = (size: number[]) => size.map((v) => Number(v.toFixed(3)));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
for (const [id, piece] of Object.entries(pieces)) {
  const { skins, size, tris } = piece.make().done(),
    doc = new Document(),
    buffer = doc.createBuffer(),
    mesh = doc.createMesh(id);
  for (const [skin, g] of Object.entries(skins)) {
    const stuff = doc
      .createMaterial(skin)
      .setMetallicFactor(0)
      .setRoughnessFactor(ROUGHNESS[skin])
      .setDoubleSided(!!piece.both);
    if (skin === "glass") stuff.setAlphaMode("BLEND").setBaseColorFactor([0.86, 0.93, 0.92, 0.2]);
    if (skin === "wood") {
      doc.createExtension(EXTTextureWebP).setRequired(true);
      stuff.setBaseColorTexture(doc.createTexture("oak").setImage(oak).setMimeType("image/webp"));
    }
    const indexOf = g.getIndex();
    if (!indexOf) throw new Error("no index");
    const part = doc
      .createPrimitive()
      .setMaterial(stuff)
      .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint16Array(indexOf.array)).setBuffer(buffer));
    const attributes: [name: string, key: string, type: GLTF.AccessorType][] = [
      ["position", "POSITION", "VEC3"],
      ["normal", "NORMAL", "VEC3"],
      ["uv", "TEXCOORD_0", "VEC2"],
    ];
    for (const [name, key, type] of attributes)
      if (g.getAttribute(name))
        part.setAttribute(
          key,
          doc
            .createAccessor()
            .setType(type)
            .setArray(new Float32Array(g.getAttribute(name).array))
            .setBuffer(buffer),
        );
    if (skin !== "glass")
      part.setAttribute(
        "COLOR_0",
        doc
          .createAccessor()
          .setType("VEC3")
          .setNormalized(true)
          .setArray(Uint16Array.from(g.getAttribute("color").array, (v) => Math.round(Math.min(1, v) * 65535)))
          .setBuffer(buffer),
      );
    mesh.addPrimitive(part);
  }
  const scene = doc.createScene(id).addChild(doc.createNode(id).setMesh(mesh));
  doc.getRoot().setDefaultScene(scene);
  await doc.transform(prune({ keepAttributes: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${out}/${id}.glb`, doc);
  index.push({ id, file: `${id}.glb`, size: tidy(size), against: piece.against, for: piece.for });
  credits.push({
    id,
    title: id.replaceAll("_", " "),
    author: "built for this map by a script",
    licence: "own work",
    source: `src/place/nature/plants/goods-models/${from}.ts`,
  });
  console.log(id, tris, tidy(size).join(" x "), tris > 1500 ? "TOO MANY" : "");
}
credits.push({
  id: "wood",
  title: "Oak Veneer 01, the wood on the shop furniture",
  author: "Jenelle van Heerden, Poly Haven",
  licence: "CC0",
  source: "https://polyhaven.com/a/oak_veneer_01",
});

if (from === "pieces") {
  const doc = await io.read(`${raw}/armchair/armchair.gltf`);
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.168, error: 0.05 }));
  for (const m of doc.getRoot().listMaterials())
    m.setMetallicRoughnessTexture(null)
      .setOcclusionTexture(null)
      .setMetallicFactor(0)
      .setRoughnessFactor(m.getName().endsWith("pillow") ? 0.45 : 0.65);
  const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
  for (const node of doc.getRoot().listNodes())
    node.setTranslation([-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2]).setName("armchair");
  await doc.transform(
    prune({ keepAttributes: false }),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], quality: 82 }),
    dedup(),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  await io.write(`${out}/armchair.glb`, doc);
  index.push({
    id: "armchair",
    file: "armchair.glb",
    size: tidy(max.map((v, i) => v - min[i])),
    against: "middle",
    for: ["corridor", "home", "service"],
  });
  credits.push({
    id: "armchair",
    title: "Modern Arm Chair 01",
    author: "Vibrant Nordic, Poly Haven",
    licence: "CC0",
    source: "https://polyhaven.com/a/modern_arm_chair_01",
  });
}
writeFileSync(`${out}/index.json`, `[\n${index.map((one) => `  ${JSON.stringify(one)}`).join(",\n")}\n]\n`);
writeFileSync(`${out}/credits.json`, `[\n${credits.map((one) => `  ${JSON.stringify(one)}`).join(",\n")}\n]\n`);
