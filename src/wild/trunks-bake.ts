import { readFileSync, writeFileSync } from "node:fs";
import { type Mesh, Vector3 } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KINDS } from "../green/kinds.ts";

/** node src/wild/trunks-bake.ts: follows the trunk of each tree model upwards and writes where its middle is and how thick it is, for squirrels to cling to. Again whenever a tree model changes. */
const STEP = 0.05,
  TOP = 0.35,
  SLICE = 0.03,
  STEM = 0.05,
  sizes = JSON.parse(readFileSync("public/trees/shapes.json", "utf8")) as Record<string, { wide: number; low: number }>,
  round = (v: number): number => Math.round(v * 1e4) / 1e4,
  out: Record<string, number[][]> = {};
for (const kind of KINDS) {
  const file = readFileSync(`public/trees/${kind}.glb`),
    { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(file).buffer, ""),
    bark = scene.getObjectByName("bark") as Mesh,
    { position } = bark.geometry.attributes;
  bark.updateWorldMatrix(true, false);
  const all = Array.from({ length: position.count }, (_, k) =>
      new Vector3().fromBufferAttribute(position, k).applyMatrix4(bark.matrixWorld),
    ),
    foot = all.filter((v) => v.y < SLICE && Math.hypot(v.x, v.z) < STEM);
  let x = foot.reduce((a, v) => a + v.x, 0) / foot.length,
    z = foot.reduce((a, v) => a + v.z, 0) / foot.length,
    r = Math.max(...foot.map((v) => Math.hypot(v.x - x, v.z - z)));
  const rows: number[][] = [];
  for (let y = 0; y <= TOP + 1e-6; y += STEP) {
    const near = all.filter((v) => Math.abs(v.y - y) < SLICE && Math.hypot(v.x - x, v.z - z) < r * 1.35 + 0.003);
    if (near.length < 5) continue;
    x = near.reduce((a, v) => a + v.x, 0) / near.length;
    z = near.reduce((a, v) => a + v.z, 0) / near.length;
    const off = near.map((v) => Math.hypot(v.x - x, v.z - z)).sort((a, b) => a - b);
    r = Math.min(r, off[Math.floor(off.length * 0.7)]);
    rows.push([round(y), round(x), round(z), round(r)]);
  }
  out[kind] = rows;
}
writeFileSync(
  "src/wild/trunks.json",
  `{\n${Object.entries(out)
    .map(
      ([k, rows]) =>
        `  "${k}": { "wide": ${round(sizes[k].wide)}, "low": ${round(sizes[k].low)}, "rows": ${JSON.stringify(rows)} }`,
    )
    .join(",\n")}\n}\n`,
);
