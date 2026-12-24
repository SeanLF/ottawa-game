import { createHash } from "node:crypto";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";

const [src, out] = process.argv.slice(2), index = JSON.parse(readFileSync(`${src}/index.json`)), LEVELS = [["near", 1500, 0.004], ["far", 150, 0.05]];
await Promise.all([MeshoptEncoder.ready, S.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }), doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), scene = doc.createScene(), say = [];
const slim = (tri, at, look, goal, error) => {
  let [list] = S.simplifyWithAttributes(tri, at, 3, look, 7, [0.3, 0.3, 0.3, 0.6, 0.6, 0.6, 4], null, Math.min(tri.length, goal * 3), error, ["ErrorAbsolute", "Prune"]);
  if (goal < 400 && list.length > goal * 4.5) [list] = S.simplifySloppy(tri, at, 3, null, goal * 3, 0.2);
  return list.length ? list : tri;
};
for (const [name, { points: n, triangles }] of Object.entries(index)) {
  const raw = readFileSync(`${src}/${name}.bin`), bytes = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), at = new Float32Array(bytes, 0, n * 3), up = new Float32Array(bytes, n * 12, n * 3), uv = new Float32Array(bytes, n * 24, n * 2), dye = new Uint8Array(bytes, n * 32, n * 4), tri = new Uint32Array(bytes, n * 36, triangles * 3), look = new Float32Array(n * 7), counts = [];
  for (let k = 0; k < n; k += 1) look.set([up[k * 3], up[k * 3 + 1], up[k * 3 + 2], dye[k * 4] / 255, dye[k * 4 + 1] / 255, dye[k * 4 + 2] / 255, (dye[k * 4 + 3] >> 4) / 15], k * 7);
  for (const [tag, goal, error] of LEVELS) {
    const list = slim(tri, at, look, goal, error), used = new Map(), keep = [], own = Uint32Array.from(list, (v) => { let to = used.get(v); if (to === undefined) { to = keep.length; used.set(v, to); keep.push(v); } return to; });
    const pick = (from, size, T) => { const to = new T(keep.length * size); keep.forEach((v, k) => { for (let q = 0; q < size; q += 1) to[k * size + q] = from[v * size + q]; }); return to; }, put = (type, array, norm = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
    const p = doc.createPrimitive().setIndices(put("SCALAR", keep.length < 65535 ? new Uint16Array(own) : own)).setAttribute("POSITION", put("VEC3", pick(at, 3, Float32Array))).setAttribute("NORMAL", put("VEC3", pick(up, 3, Float32Array))).setAttribute("TEXCOORD_0", put("VEC2", pick(uv, 2, Float32Array))).setAttribute("COLOR_0", put("VEC4", pick(dye, 4, Uint8Array), true));
    scene.addChild(doc.createNode(`${name}-${tag}`).setMesh(doc.createMesh(`${name}-${tag}`).addPrimitive(p)));
    counts.push(own.length / 3);
  }
  say.push(`${name} ${triangles} > ${counts.join(" / ")}`);
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizeTexcoord: 14 }));
const done = await io.writeBinary(doc), file = `furniture-${createHash("sha1").update(done).digest("hex").slice(0, 8)}.glb`;
for (const old of readdirSync(out)) if (/^furniture-[0-9a-f]{8}\.glb$/.test(old) && old !== file) rmSync(`${out}/${old}`);
writeFileSync(`${out}/${file}`, done);
writeFileSync(`${out}/furniture-pack.json`, JSON.stringify({ file }));
console.log(say.join("\n"));
console.log(file, (done.length / 1000).toFixed(0), "kB");
