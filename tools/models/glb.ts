// @ts-nocheck
import { Document, Logger } from "@gltf-transform/core";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";

await Promise.all([MeshoptEncoder.ready, S.ready]);
export const writer =
  (io, pack = false) =>
  async (path, at, up, extra, index) => {
    const n = at.length / 3,
      [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(index), true, true),
      pick = (src, size, T) => {
        const out = new T(count * size);
        for (let k = 0; k < n; k += 1)
          if (remap[k] !== 0xffffffff) for (let q = 0; q < size; q += 1) out[remap[k] * size + q] = src[k * size + q];
        return out;
      },
      tri = index.map((k) => k);
    for (let k = 0; k < tri.length; k += 1) tri[k] = remap[tri[k]];
    const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)),
      buffer = doc.createBuffer(),
      acc = (type, array, norm = false) =>
        doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer),
      p = doc
        .createPrimitive()
        .setIndices(acc("SCALAR", new Uint16Array(tri)))
        .setAttribute("POSITION", acc("VEC3", pick(at, 3, Float32Array)))
        .setAttribute("NORMAL", acc("VEC3", pick(up, 3, Float32Array)));
    for (const [name, [type, size, T, src, norm]] of Object.entries(extra))
      p.setAttribute(name, acc(type, pick(src, size, T), norm));
    doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(p)));
    if (pack)
      await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 8 }));
    await io.write(path, doc);
    return tri.length / 3;
  };
export const slim = (index, at, attr, size, weights, goal, error) => {
  let [out] = S.simplifyWithAttributes(
    index,
    at,
    3,
    attr,
    size,
    weights,
    null,
    Math.min(index.length, goal * 3),
    error,
    ["Prune"],
  );
  if (out.length > goal * 4) [out] = S.simplifySloppy(index, at, 3, null, goal * 3, 0.3);
  return new Uint32Array(out);
};
