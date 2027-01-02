import { createHash } from "node:crypto";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { Document, type GLTF, Logger, NodeIO, type TypedArray } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";

interface Entry {
  points: number;
  triangles: number;
}
interface Opened {
  at: Float32Array<ArrayBuffer>;
  up: Float32Array<ArrayBuffer>;
  uv: Float32Array<ArrayBuffer>;
  dye: Uint8Array<ArrayBuffer>;
  tri: Uint32Array<ArrayBuffer>;
  look: Float32Array<ArrayBuffer>;
  high: number;
  triangles: number;
}
const [src, out] = process.argv.slice(2),
  index: Record<string, Entry> = JSON.parse(readFileSync(`${src}/index.json`, "utf8")),
  LEVELS: [string, number, number][] = [
    ["near", 1700, 0.003],
    ["far", 170, 0.04],
    ["speck", 44, 0.1],
  ],
  SNOW = 13,
  TALL = 2,
  HAND = "__",
  FLAT = 1e-9;
await Promise.all([MeshoptEncoder.ready, S.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }),
  doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)),
  buffer = doc.createBuffer(),
  scene = doc.createScene(),
  say: string[] = [];
const slim = (tri: Uint32Array, at: Float32Array, look: Float32Array, goal: number, error: number): Uint32Array => {
  let [list] = S.simplifyWithAttributes(
    tri,
    at,
    3,
    look,
    7,
    [0.3, 0.3, 0.3, 0.6, 0.6, 0.6, 4],
    null,
    Math.min(tri.length, goal * 3),
    error,
    ["ErrorAbsolute", "Prune"],
  );
  if (goal < 400 && list.length > goal * 4.5)
    for (const more of [1, 1.5, 2, 3, 4]) {
      [list] = S.simplifySloppy(tri, at, 3, null, goal * 3 * more, 0.2);
      if (list.length >= goal * 1.5) break;
    }
  return list.length ? list : tri;
};
const real = (all: Uint32Array, at: Float32Array): Uint32Array<ArrayBuffer> => {
  const kept: number[] = [];
  for (let k = 0; k < all.length; k += 3) {
    const [a, b, c] = [all[k] * 3, all[k + 1] * 3, all[k + 2] * 3],
      u = [0, 1, 2].map((q) => at[b + q] - at[a + q]),
      v = [0, 1, 2].map((q) => at[c + q] - at[a + q]);
    if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > FLAT)
      kept.push(all[k], all[k + 1], all[k + 2]);
  }
  return Uint32Array.from(kept);
};
const open = (name: string): Opened => {
  const { points: n, triangles } = index[name],
    raw = readFileSync(`${src}/${name}.bin`),
    bytes = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer,
    at = new Float32Array(bytes, 0, n * 3),
    up = new Float32Array(bytes, n * 12, n * 3),
    uv = new Float32Array(bytes, n * 24, n * 2),
    dye = new Uint8Array(bytes, n * 32, n * 4),
    all = new Uint32Array(bytes, n * 36, triangles * 3),
    look = new Float32Array(n * 7),
    tri = real(all, at);
  let high = 0;
  for (let k = 0; k < n; k += 1) {
    look.set(
      [
        up[k * 3],
        up[k * 3 + 1],
        up[k * 3 + 2],
        dye[k * 4] / 255,
        dye[k * 4 + 1] / 255,
        dye[k * 4 + 2] / 255,
        (dye[k * 4 + 3] >> 4) / 15,
      ],
      k * 7,
    );
    high = Math.max(high, at[k * 3 + 1]);
  }
  return { at, up, uv, dye, tri, look, high, triangles };
};
for (const name of Object.keys(index)) {
  if (name.includes(HAND)) continue;
  const whole = open(name),
    { high, triangles } = whole,
    counts = [];
  for (const [tag, goal, error] of LEVELS) {
    const made = index[name + HAND + tag] ? open(name + HAND + tag) : null,
      { at, up, uv, dye, tri, look } = made ?? whole;
    if (!made && tag === "speck" && high < TALL && !name.startsWith("signal_")) continue;
    const snow = (v: number): boolean => dye[v * 4 + 3] >> 4 === SNOW,
      bare: number[] = [],
      capped: number[] = [];
    for (let k = 0; k < tri.length; k += 3) (snow(tri[k]) ? capped : bare).push(tri[k], tri[k + 1], tri[k + 2]);
    const cap = tag === "near" && capped.length ? slim(Uint32Array.from(capped), at, look, 260, 0.008) : [],
      list = Uint32Array.from([...(made ? bare : slim(Uint32Array.from(bare), at, look, goal, error)), ...cap]),
      used = new Map<number, number>(),
      keep: number[] = [],
      own = Uint32Array.from(list, (v) => {
        let to = used.get(v);
        if (to === undefined) {
          to = keep.length;
          used.set(v, to);
          keep.push(v);
        }
        return to;
      });
    const pick = <A extends Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>>(
        from: A,
        size: number,
        Kind: new (length: number) => A,
      ): A => {
        const to = new Kind(keep.length * size);
        keep.forEach((v, k) => {
          for (let q = 0; q < size; q += 1) to[k * size + q] = from[v * size + q];
        });
        return to;
      },
      put = (type: GLTF.AccessorType, array: TypedArray, norm = false) =>
        doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
    const laid = (to: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> => {
      keep.forEach((v, k) => {
        if (snow(v)) to[k * 3 + 1] -= uv[v * 2 + 1];
      });
      return to;
    };
    const p = doc
      .createPrimitive()
      .setIndices(put("SCALAR", keep.length < 65535 ? new Uint16Array(own) : own))
      .setAttribute("POSITION", put("VEC3", laid(pick(at, 3, Float32Array))))
      .setAttribute("NORMAL", put("VEC3", pick(up, 3, Float32Array)))
      .setAttribute("TEXCOORD_0", put("VEC2", pick(uv, 2, Float32Array)))
      .setAttribute("COLOR_0", put("VEC4", pick(dye, 4, Uint8Array), true));
    scene.addChild(doc.createNode(`${name}-${tag}`).setMesh(doc.createMesh(`${name}-${tag}`).addPrimitive(p)));
    counts.push(own.length / 3);
  }
  say.push(`${name} ${triangles} > ${counts.join(" / ")}`);
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium", quantizeTexcoord: 14 }));
const done = await io.writeBinary(doc),
  file = `furniture-${createHash("sha1").update(done).digest("hex").slice(0, 8)}.glb`;
for (const old of readdirSync(out))
  if (/^furniture-[0-9a-f]{8}\.glb$/.test(old) && old !== file) rmSync(`${out}/${old}`);
writeFileSync(`${out}/${file}`, done);
writeFileSync(`${out}/furniture-pack.json`, JSON.stringify({ file }));
console.log(say.join("\n"));
console.log(file, (done.length / 1000).toFixed(0), "kB");
