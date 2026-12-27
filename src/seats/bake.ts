// @ts-nocheck
import { readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import * as THREE from "three";
import { spotsOf } from "./find.ts";

/** Reads from the shapes of the kit where one can sit, once, so that the page has nothing to search: `node src/seats/bake.ts <kit folder> <list> <out>`. */
const [kit, list, out] = process.argv.slice(2),
  TABLES = /^(picnic|table_|chess)/,
  NEVER =
    /^(art|statue|bust|plaque|hydrant|fence|lamp|sign|signal|bin|sorting|meter|news|post_|bollard|cups|books|fountain|charger|repair|container|lift|play_|climb|slide|rack|comb|hoop|ring|grit|planter|springer|sandbox|balance|muskoka_table)/;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }),
  doc = await io.read(`${kit}/${JSON.parse(readFileSync(`${kit}/${list}`, "utf8")).pack}`),
  found = {},
  round = (v) => +v.toFixed(3);
for (const node of doc.getRoot().listNodes()) {
  const name = node.getName(),
    mesh = node.getMesh();
  if (!mesh || !name.endsWith("-near") || NEVER.test(name)) continue;
  const g = new THREE.BufferGeometry(),
    [p] = mesh.listPrimitives(),
    at = p.getAttribute("POSITION"),
    own = new Float32Array(at.getCount() * 3),
    e = [];
  for (let k = 0; k < at.getCount(); k += 1) own.set(at.getElement(k, e), k * 3);
  g.setAttribute("position", new THREE.BufferAttribute(own, 3));
  if (p.getIndices()) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(p.getIndices().getArray()), 1));
  g.applyMatrix4(new THREE.Matrix4().fromArray(node.getWorldMatrix()));
  const t = performance.now(),
    spots = spotsOf(g, TABLES.test(name));
  if (spots.length) {
    found[name.slice(0, -5)] = spots.map((s) => [s.x, s.y, s.z, Math.atan2(-s.dz, s.dx)].map(round));
    console.log(
      name,
      at.getCount(),
      `${Math.round(performance.now() - t)} ms`,
      spots.length,
      spots
        .slice(0, 3)
        .map((s) => `${round(s.x)},${round(s.y)},${round(s.z)} > ${round(s.dx)},${round(s.dz)} ${round(s.worth)}`)
        .join(" | "),
    );
  }
}
writeFileSync(out, JSON.stringify(found));
