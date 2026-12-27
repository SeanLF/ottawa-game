// @ts-nocheck
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import { SHAPES } from "./kinds.ts";
import { lightOf } from "./light.ts";

const MOST = 2500,
  LEAVES = 2050;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const floats = (a) => new Float32Array(Array.from({ length: a.getCount() }, (_, k) => a.getElement(k, [])).flat());
for (const [shape, kind] of Object.entries(SHAPES)) {
  const doc = await io.read(`public/trees/${kind}.glb`);
  const part = (name) =>
    doc
      .getRoot()
      .listNodes()
      .find((n) => n.getName() === name)
      .getMesh()
      .listPrimitives()[0];

  const leaf = part("near"),
    from = new THREE.BufferGeometry(),
    at = leaf.getAttribute("POSITION");
  from.setAttribute("position", new THREE.BufferAttribute(floats(at), 3));
  from.setIndex(new THREE.BufferAttribute(new Uint32Array(leaf.getIndices().getArray()), 1));
  const oneOf = Math.ceil(from.index.count / 3 / LEAVES),
    fewer = lightOf(from, oneOf, 0.93 * Math.sqrt(oneOf));
  leaf.setAttribute("POSITION", at.clone().setNormalized(false).setArray(fewer.attributes.position.array));
  leaf.setIndices(leaf.getIndices().clone().setArray(new Uint32Array(fewer.index.array)));
  compactPrimitive(leaf);

  const bark = part("bark"),
    goal = (MOST - fewer.index.count / 3) * 3,
    points = floats(bark.getAttribute("POSITION")),
    index = new Uint32Array(bark.getIndices().getArray());
  let [list] = MeshoptSimplifier.simplify(index, points, 3, goal, 1, ["Prune"]);
  if (list.length > goal) [list] = MeshoptSimplifier.simplifySloppy(index, points, 3, null, goal, 1);
  bark.setIndices(bark.getIndices().clone().setArray(new Uint32Array(list)));
  compactPrimitive(bark);

  console.log(shape, kind, "leaves", fewer.index.count / 3, "one of", oneOf, "bark", list.length / 3);
  await doc.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`public/trees/shape-${shape}.glb`, doc);
}
