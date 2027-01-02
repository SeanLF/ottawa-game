import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { type Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { z } from "zod";
import { glbCount } from "../../src/place/buildings/landmarks/missing-nodes.ts";
import slots from "../../src/place/buildings/nordic/generator/data/slots.json" with { type: "json" };
import { colour, type Slot } from "../../src/place/buildings/nordic/generator/material-slots.ts";
import type { Mesh } from "../../src/place/buildings/nordic/generator/mesh-writer.ts";
import { roofFinish } from "../../src/place/buildings/nordic/generator/roof-finish.ts";
import chateau from "./chateau-laurier.json" with { type: "json" };
import east from "./east-block.json" with { type: "json" };

const levels = ["close", "near", "2-mid", "far"] as const;
type Level = (typeof levels)[number];
const point = z.tuple([z.number(), z.number(), z.number()]);
const line = z.tuple([point, point]);
const size = z.number().positive();
const slot = z.custom<Slot>((value) => typeof value === "string" && Object.hasOwn(slots, value));
const rowSchema = z.object({
  from: z.string(),
  far: z.string().optional(),
  to: z.string(),
  turn: z.number(),
  copper: slot,
  stone: slot,
  tones: z.record(z.string(), z.string()),
  caps: z.array(z.object({ line, falls: line, wide: size })).optional(),
  cresting: z.array(z.object({ line, high: size, pitch: size })).optional(),
  eaves: z.array(z.object({ line, out: point, wide: size, high: size })).optional(),
  finials: z.array(z.object({ at: point, high: size, wide: size })).optional(),
  chimneys: z.array(z.object({ at: point, turn: z.number(), size: z.tuple([size, size, size]) })).optional(),
  dormers: z.array(z.object({ at: point, turn: z.number(), high: size })).optional(),
});
type Landmark = z.infer<typeof rowSchema>;

function add(doc: Document, mesh: Mesh, tones: Landmark["tones"]) {
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const buffer = root.listBuffers()[0];
  const made = doc.createMesh("Roof finish");
  for (const [slot, piece] of mesh.parts) {
    const look = slots[slot as keyof typeof slots];
    const tone = colour(tones[slot] ?? look.plain);
    const material = doc
      .createMaterial(slot)
      .setBaseColorFactor([0.999, 0.999, 0.999, 1])
      .setRoughnessFactor(look.rough);
    const positions = doc.createAccessor().setType("VEC3").setArray(Float32Array.from(piece.at)).setBuffer(buffer);
    const normals = doc.createAccessor().setType("VEC3").setArray(Float32Array.from(piece.normal)).setBuffer(buffer);
    const colors = doc
      .createAccessor()
      .setType("VEC4")
      .setArray(Float32Array.from(piece.tint, (v, k) => v * (tone[k % 4] ?? 1)))
      .setBuffer(buffer);
    const index = doc.createAccessor().setType("SCALAR").setArray(Uint32Array.from(piece.index)).setBuffer(buffer);
    made.addPrimitive(
      doc
        .createPrimitive()
        .setMaterial(material)
        .setAttribute("POSITION", positions)
        .setAttribute("NORMAL", normals)
        .setAttribute("COLOR_0", colors)
        .setIndices(index),
    );
  }
  scene.addChild(doc.createNode("Roof finish").setMesh(made));
}

async function bake(io: NodeIO, row: Landmark, level: Level, input: string, output: string) {
  const base = level === "far" ? (row.far ?? row.from) : row.from;
  const from = join(input, `${base}-${level}.glb`);
  const to = join(output, `${row.to}-${level}.glb`);
  const doc = await io.read(from);
  const mesh = roofFinish(row, level === "close" || level === "near").turned({
    sin: Math.sin(row.turn),
    cos: Math.cos(row.turn),
  });
  add(doc, mesh, row.tones);
  await io.write(to, doc);
  const before = glbCount(from);
  const after = glbCount(to);
  if (after !== before + mesh.triangles) throw new Error(`${row.to} ${level} changed base triangle count`);
  console.log(row.to, level, before, "→", after);
}

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Specify the source models directory and a new output directory");
await mkdir(output);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});
for (const row of z.array(rowSchema).parse([chateau, east])) {
  for (const level of levels) await bake(io, row, level, input, output);
}
