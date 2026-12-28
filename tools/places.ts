import { NodeIO, type TypedArray } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [from, to, wide = "16"] = process.argv.slice(2),
  SIDE = Number(wide),
  PIECE = 16_000;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(from),
  one: number[] = [];
const spread = (v: number): number => {
  let n = v & 1023;
  n = (n | (n << 8)) & 0x00ff00ff;
  n = (n | (n << 4)) & 0x0f0f0f0f;
  n = (n | (n << 2)) & 0x33333333;
  return (n | (n << 1)) & 0x55555555;
};
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  for (const p of mesh.listPrimitives()) {
    const at = p.getAttribute("POSITION"),
      rawIndex = p.getIndices()?.getArray(),
      scale = node.getWorldScale();
    if (!at || !rawIndex) throw new Error("a piece has no positions or faces");
    const low = at.getMinNormalized([]),
      index = rawIndex,
      n = index.length / 3,
      key = new Uint32Array(n),
      xyz = new Float32Array(at.getCount() * 2);
    for (let k = 0; k < at.getCount(); k += 1) {
      at.getElement(k, one);
      xyz[k * 2] = (one[0] - low[0]) * scale[0];
      xyz[k * 2 + 1] = (one[2] - low[2]) * scale[2];
    }
    for (let t = 0; t < n; t += 1) {
      let x = 0,
        z = 0;
      for (let c = 0; c < 3; c += 1) {
        x += xyz[index[t * 3 + c] * 2] / 3;
        z += xyz[index[t * 3 + c] * 2 + 1] / 3;
      }
      key[t] = spread(Math.floor(x / SIDE)) | (spread(Math.floor(z / SIDE)) << 1);
    }
    const order = Uint32Array.from({ length: n }, (_, t) => t).sort((a, b) => key[a] - key[b] || a - b),
      next = new Uint32Array(index.length);
    order.forEach((t, k) => {
      next.set([index[t * 3], index[t * 3 + 1], index[t * 3 + 2]], k * 3);
    });
    const kept: number[] = [];
    let place = new Map<number, number>();
    for (let k = 0; k < next.length; k += 1) {
      if (k % (PIECE * 3) === 0) place = new Map();
      let v = place.get(next[k]);
      if (v === undefined) {
        v = kept.length;
        kept.push(next[k]);
        place.set(next[k], v);
      }
      next[k] = v;
    }
    for (const name of p.listSemantics()) {
      const was = p.getAttribute(name),
        list = was?.getArray(),
        size = was?.getElementSize();
      if (!was || !list || !size) continue;
      const moved = new (list.constructor as new (length: number) => TypedArray)(kept.length * size);
      kept.forEach((v, k) => {
        moved.set(list.subarray(v * size, v * size + size), k * size);
      });
      p.setAttribute(name, was.clone().setArray(moved));
    }
    p.setIndices(doc.createAccessor().setType("SCALAR").setArray(next).setBuffer(at.getBuffer()));
  }
}
await doc.transform(prune());
await io.write(to, doc);
