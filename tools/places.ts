// @ts-nocheck
/**
 * Puts the triangles of a landmark in the order of the place they stand at, so that src/buildings/landmarks.ts, which cuts a model up by that order,
 * gets pieces that stand together and can be left out when nobody looks there: node tools/places.ts <in.glb> <out.glb> [metres of a place]
 * Nothing else changes: the same corners, colours, parts and order of the parts.
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [from, to, wide = "16"] = process.argv.slice(2),
  SIDE = Number(wide),
  /** As MOST in src/buildings/landmarks.ts. */ PIECE = 16_000;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(from),
  one = [];
/** The Z-order of a place: neighbours in it are neighbours on the ground. */
const spread = (v) => {
  let n = v & 1023;
  n = (n | (n << 8)) & 0x00ff00ff;
  n = (n | (n << 4)) & 0x0f0f0f0f;
  n = (n | (n << 2)) & 0x33333333;
  return (n | (n << 1)) & 0x55555555;
};
for (const node of doc
  .getRoot()
  .listNodes()
  .filter((n) => n.getMesh()))
  for (const p of node.getMesh().listPrimitives()) {
    const at = p.getAttribute("POSITION"),
      scale = node.getWorldScale(),
      low = at.getMinNormalized([]),
      index = p.getIndices().getArray(),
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
    /** Every piece has its own corners, in the order it uses them: a corner shared with a piece far off would stretch both. */
    const kept = [];
    let place = new Map();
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
        list = was.getArray(),
        size = was.getElementSize(),
        moved = new list.constructor(kept.length * size);
      kept.forEach((v, k) => {
        moved.set(list.subarray(v * size, v * size + size), k * size);
      });
      p.setAttribute(name, was.clone().setArray(moved));
    }
    p.setIndices(doc.createAccessor().setType("SCALAR").setArray(next).setBuffer(at.getBuffer()));
  }
/** Written as it came, without meshopt()'s own reordering: that would undo the places. */
await doc.transform(prune());
await io.write(to, doc);
