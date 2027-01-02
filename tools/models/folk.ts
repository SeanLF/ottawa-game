import { readFileSync } from "node:fs";
import { Document, type GLTF, NodeIO, type TypedArray } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";

const [from, to] = process.argv.slice(2),
  list = JSON.parse(readFileSync(`${to}/index.json`, "utf8"));
await Promise.all([MeshoptEncoder.ready, S.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }),
  say = [];
for (const { id } of list) {
  const raw = <T extends Float32Array | Uint32Array | Uint8Array>(k: string, T: new (buffer: ArrayBufferLike) => T) => {
    const b = readFileSync(`${from}/${id}.${k}`);
    return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
  const at = raw("v", Float32Array),
    up = raw("n", Float32Array),
    uv = raw("uv", Float32Array),
    t = raw("t", Uint32Array),
    bone = raw("b", Uint8Array),
    share = raw("w", Float32Array),
    n = at.length / 3,
    soft = new Float32Array(n * 5);
  for (let k = 0; k < n; k += 1) soft.set([up[k * 3], up[k * 3 + 1], up[k * 3 + 2], uv[k * 2], uv[k * 2 + 1]], k * 5);
  const goals: [string, number][] = [
    ["near", 5200],
    ["far", 900],
  ];
  for (const [tag, goal] of goals) {
    let [index] = S.simplifyWithAttributes(
      t,
      at,
      3,
      soft,
      5,
      [0.3, 0.3, 0.3, 1.5, 1.5],
      null,
      goal * 3,
      tag === "near" ? 0.02 : 0.2,
      ["Prune"],
    );
    if (tag === "far" && index.length > goal * 4.5) [index] = S.simplifySloppy(t, at, 3, null, goal * 3, 0.2);
    const [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(index), true, true),
      pick = <T extends TypedArray>(src: TypedArray, size: number, T: new (length: number) => T) => {
        const out = new T(count * size);
        for (let k = 0; k < n; k += 1)
          if (remap[k] !== 0xffffffff) for (let q = 0; q < size; q += 1) out[remap[k] * size + q] = src[k * size + q];
        return out;
      };
    const tri = new Uint32Array(index);
    for (let k = 0; k < tri.length; k += 1) tri[k] = remap[tri[k]];
    const doc = new Document(),
      buffer = doc.createBuffer(),
      acc = (type: GLTF.AccessorType, array: TypedArray) =>
        doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const four = new Uint8Array(count * 4),
      b3 = pick(bone, 3, Uint8Array),
      w3 = pick(share, 3, Float32Array),
      w4 = new Float32Array(count * 4);
    for (let k = 0; k < count; k += 1)
      for (let q = 0; q < 3; q += 1) {
        four[k * 4 + q] = b3[k * 3 + q];
        w4[k * 4 + q] = w3[k * 3 + q];
      }
    const p = doc
      .createPrimitive()
      .setIndices(acc("SCALAR", new Uint16Array(tri)))
      .setAttribute("POSITION", acc("VEC3", pick(at, 3, Float32Array)))
      .setAttribute("NORMAL", acc("VEC3", pick(up, 3, Float32Array)))
      .setAttribute("TEXCOORD_0", acc("VEC2", pick(uv, 2, Float32Array)))
      .setAttribute("JOINTS_0", acc("VEC4", four))
      .setAttribute("WEIGHTS_0", acc("VEC4", w4));
    doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(p)));
    await io.write(`${to}/${id}-${tag}.glb`, doc);
    say.push(`${tag} ${index.length / 3}`);
  }
}
console.log(say.slice(0, 8).join(", "), "...", say.length);
