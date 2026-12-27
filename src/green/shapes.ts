import { type Accessor, NodeIO } from "@gltf-transform/core";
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
const floats = (a: Accessor) =>
  new Float32Array(Array.from({ length: a.getCount() }, (_, k) => a.getElement(k, [])).flat());
for (const [shape, kind] of Object.entries(SHAPES)) {
  const doc = await io.read(`public/trees/${kind}.glb`);
  const part = (name: string) => {
    const node = doc
      .getRoot()
      .listNodes()
      .find((n) => n.getName() === name);
    if (!node) throw new Error("no node");
    const mesh = node.getMesh();
    if (!mesh) throw new Error("no mesh");
    return mesh.listPrimitives()[0];
  };

  const leaf = part("near"),
    from = new THREE.BufferGeometry(),
    at = leaf.getAttribute("POSITION");
  if (!at) throw new Error("no at");
  const leafIndices = leaf.getIndices();
  if (!leafIndices) throw new Error("no indices");
  const leafArray = leafIndices.getArray();
  if (!leafArray) throw new Error("no indices array");
  from.setAttribute("position", new THREE.BufferAttribute(floats(at), 3));
  from.setIndex(new THREE.BufferAttribute(new Uint32Array(leafArray), 1));
  const fromIndex = from.index;
  if (!fromIndex) throw new Error("no index");
  const oneOf = Math.ceil(fromIndex.count / 3 / LEAVES),
    fewer = lightOf(from, oneOf, 0.93 * Math.sqrt(oneOf));
  const fewerIndex = fewer.index;
  if (!fewerIndex) throw new Error("no index");
  leaf.setAttribute(
    "POSITION",
    at
      .clone()
      .setNormalized(false)
      .setArray(fewer.attributes.position.array as Float32Array<ArrayBuffer>),
  );
  leaf.setIndices(leafIndices.clone().setArray(new Uint32Array(fewerIndex.array)));
  compactPrimitive(leaf);

  const bark = part("bark"),
    goal = (MOST - fewerIndex.count / 3) * 3;
  const barkAt = bark.getAttribute("POSITION");
  if (!barkAt) throw new Error("no at");
  const barkIndices = bark.getIndices();
  if (!barkIndices) throw new Error("no indices");
  const barkArray = barkIndices.getArray();
  if (!barkArray) throw new Error("no indices array");
  const points = floats(barkAt),
    index = new Uint32Array(barkArray);
  let [list] = MeshoptSimplifier.simplify(index, points, 3, goal, 1, ["Prune"]);
  if (list.length > goal) [list] = MeshoptSimplifier.simplifySloppy(index, points, 3, null, goal, 1);
  bark.setIndices(barkIndices.clone().setArray(new Uint32Array(list)));
  compactPrimitive(bark);

  console.log(shape, kind, "leaves", fewerIndex.count / 3, "one of", oneOf, "bark", list.length / 3);
  await doc.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`public/trees/shape-${shape}.glb`, doc);
}
