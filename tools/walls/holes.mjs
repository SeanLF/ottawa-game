import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";

await MeshoptDecoder.ready;
const SHOTS = 200_000,
  AWAY = 2.5,
  ASKEW = 0.5,
  DEEPER = 0.25,
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const shape = async (file, only = /./) => {
  const doc = await io.read(file),
    node = doc
      .getRoot()
      .listNodes()
      .find((n) => n.getMesh()),
    scale = node.getWorldScale(),
    move = node.getWorldTranslation(),
    at = [],
    index = [],
    one = [];
  for (const p of node.getMesh().listPrimitives()) {
    if (!only.test(p.getMaterial().getName())) continue;
    const from = at.length / 3,
      a = p.getAttribute("POSITION");
    for (let k = 0; k < a.getCount(); k += 1) {
      a.getElement(k, one);
      at.push(...one.map((v, c) => v * scale[c] + move[c]));
    }
    for (const v of p.getIndices().getArray()) index.push(from + v);
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
};
let seed = 1;
const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const [close, ...forms] = process.argv.slice(2),
  stone = await shape(close, /^sandstone/),
  tri = new THREE.Triangle(),
  areas = [],
  n = stone.index.count / 3;
const corner = (t) =>
  tri.setFromAttributeAndIndices(stone.attributes.position, ...[0, 1, 2].map((k) => stone.index.getX(t * 3 + k)));
let whole = 0;
for (let t = 0; t < n; t += 1) {
  whole += corner(t).getArea();
  areas.push(whole);
}
const shots = Array.from({ length: SHOTS }, () => {
  const goal = next() * whole;
  let low = 0,
    high = n - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (areas[mid] < goal) low = mid + 1;
    else high = mid;
  }
  corner(low);
  let u = next(),
    v = next();
  if (u + v > 1) [u, v] = [1 - u, 1 - v];
  const at = tri.a
      .clone()
      .multiplyScalar(1 - u - v)
      .addScaledVector(tri.b, u)
      .addScaledVector(tri.c, v),
    way = tri
      .getNormal(new THREE.Vector3())
      .negate()
      .add(new THREE.Vector3(next() - 0.5, next() - 0.5, next() - 0.5).multiplyScalar(ASKEW))
      .normalize();
  return new THREE.Ray(at.addScaledVector(way, -AWAY), way);
});
const depths = async (file) => {
  const tree = new MeshBVH(await shape(file));
  return shots.map((ray) => tree.raycastFirst(ray, THREE.DoubleSide)?.distance ?? Infinity);
};
const old = await depths(close);
for (const file of forms) {
  const now = await depths(file),
    lost = now.flatMap((d, k) => (d > old[k] + DEEPER ? [k] : []));
  console.log(
    file.split("/").at(-1),
    "deeper",
    lost.length,
    "of",
    SHOTS,
    "nearer",
    now.filter((d, k) => d < old[k] - DEEPER).length,
    lost
      .slice(0, 400)
      .filter((_, k) => k % 50 === 0)
      .map((k) =>
        shots[k]
          .at(old[k], new THREE.Vector3())
          .toArray()
          .map((v) => v.toFixed(1))
          .join(" "),
      ),
  );
}
