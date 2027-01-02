import { writeFileSync } from "node:fs";
import { Document, type GLTF, NodeIO, VertexLayout } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { reorder, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const [from, to] = process.argv.slice(2),
  INCH = 0.0254,
  HUB = -112.99 * INCH,
  TAIL = [-338.29 * INCH, 67.86 * INCH],
  TIPS = 0.0471,
  MIDDLE = -186 * INCH,
  BIN = 0.3;
const PART = { coat: 1, hull: 5, rotor: 7, tail: 8 },
  SIGN = { wide: 1024, high: 128, white: 32 };
interface RawTri {
  name: string;
  at: number[][];
  up: number[][];
}
interface Tri extends RawTri {
  part: number | "skid";
}
const STRIPES: Record<string, number> = { DarkBlue: 0, SteelBlue: 0.35, SkyBlue: 0.65 },
  GREYS: Record<string, number> = {
    "CD-METRF_LTGRAY1": 0.42,
    "CD-METAL_BLACK1": 0.05,
    "CD-MATTE_BLACK1": 0.04,
    "CD-GLASS_MDGRAY1": 0.03,
    material: 0.8,
    "CD-METAL_OWHITE1": 0.86,
  };
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setVertexLayout(VertexLayout.SEPARATE),
  doc = await io.read(from),
  all: Tri[] = [];
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(),
    m = node.getWorldMatrix();
  for (const p of mesh?.listPrimitives() ?? []) {
    if (p.getMode() !== 4) continue;
    const pos = p.getAttribute("POSITION")!,
      nor = p.getAttribute("NORMAL")!,
      idx = p.getIndices(),
      n = idx?.getCount() ?? pos.getCount(),
      name = p.getMaterial()!.getName(),
      tris: RawTri[] = [];
    const put = (v: number[], w: number): number[] =>
        [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * w),
      ours = ([x, y, z]: number[]): number[] => [z, y, -x];
    for (let k = 0; k < n; k += 3)
      tris.push({
        name,
        at: [0, 1, 2].map((q) =>
          ours(put(pos.getElement(idx ? idx.getScalar(k + q) : k + q, []), 1)).map((v) => v * INCH),
        ),
        up: [0, 1, 2].map((q) => {
          const v = ours(put(nor.getElement(idx ? idx.getScalar(k + q) : k + q, []), 0)),
            l = Math.hypot(...v) || 1;
          return v.map((c) => c / l);
        }),
      });
    const range = [0, 1, 2]
        .map((q) => tris.flatMap((t) => t.at.map((v) => v[q])))
        .map((l) => [Math.min(...l), Math.max(...l)]),
      mid = range.map(([a, b]) => (a + b) / 2),
      long = range[0][1] - range[0][0];
    const tail =
        Math.hypot(mid[0] - TAIL[0], mid[1] - TAIL[1]) < 0.8 &&
        mid[2] < -0.05 &&
        Math.abs(mid[2]) < 0.3 &&
        range[2][1] - range[2][0] < 0.3 &&
        long < 0.5,
      top = mid[1] > 104 * INCH,
      skid = range[1][1] < 21 * INCH;
    for (const t of tris) all.push({ ...t, part: top ? PART.rotor : tail ? PART.tail : skid ? "skid" : 0 });
  }
}
const middle = (t: Tri, q: number): number => (t.at[0][q] + t.at[1][q] + t.at[2][q]) / 3,
  bins = new Map<number, [number, number]>();
for (const t of all)
  if (t.part === 0) {
    const k = Math.round(middle(t, 0) / BIN),
      b = bins.get(k) ?? [Infinity, -Infinity];
    for (const v of t.at) {
      b[0] = Math.min(b[0], v[1]);
      b[1] = Math.max(b[1], v[1]);
    }
    bins.set(k, b);
  }
const outward = (t: Tri): number => {
  const [a, b, c] = t.at,
    u = b.map((v, q) => v - a[q]),
    w = c.map((v, q) => v - a[q]),
    n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
    [lo, hi] = bins.get(Math.round(middle(t, 0) / BIN)) ?? [1, 2];
  return (
    n[1] * (middle(t, 1) - (lo + hi) / 2) + n[2] * middle(t, 2) + n[0] * (middle(t, 0) > -1.6 ? middle(t, 0) + 1.6 : 0)
  );
};
const pairs = new Map<string, Tri[]>(),
  key = (t: Tri): string =>
    t.at
      .map((v) => v.map((c) => Math.round(c * 2000)).join())
      .sort()
      .join("|");
for (const t of all) {
  const k = key(t);
  pairs.set(k, [...(pairs.get(k) ?? []), t]);
}
const kept = [...pairs.values()].map((l) =>
  l.length < 2
    ? l[0]
    : l[0].part === PART.tail || l[0].part === PART.rotor
      ? (l.find((t) => t.name.startsWith("CD")) ?? l[0])
      : l.reduce((a, b) => (outward(b) > outward(a) ? b : a)),
);
const low = Math.min(...kept.flatMap((t) => t.at.map((v) => v[1])));
const words = (y: number, says: string): string =>
  `<text x="${SIGN.wide / 2}" y="${y}" text-anchor="middle" font-family="Helvetica" font-weight="700" font-size="112" textLength="${SIGN.wide - 60}" lengthAdjust="spacingAndGlyphs" fill="#101418">${says}</text>`;
const high = SIGN.high * 2 + SIGN.white,
  picture = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIGN.wide}" height="${high}"><rect width="100%" height="100%" fill="#fff"/>${words(104, "POLICE")}${words(104 + SIGN.high, "AMBULANCE")}</svg>`,
    ),
  )
    .webp({ lossless: true })
    .toBuffer();
const out = {
  at: [] as number[],
  up: [] as number[],
  uv: [] as number[],
  tint: [] as number[],
  part: [] as number[],
  hub: [] as number[],
};
for (const t of kept) {
  const stripe = STRIPES[t.name],
    part =
      t.part === PART.rotor || t.part === PART.tail
        ? t.part
        : t.part === "skid"
          ? 0
          : stripe !== undefined
            ? PART.coat
            : t.name === "CD-METAL_OWHITE1"
              ? PART.hull
              : 0,
    grey = t.part === "skid" ? 0.09 : part === PART.rotor ? 0.1 : (GREYS[t.name] ?? 0.1);
  t.at.forEach(([x, y, z], q: number) => {
    const level = part === PART.rotor ? y - (x - HUB) * TIPS : y;
    out.at.push(x - MIDDLE, level - low, z);
    out.up.push(...t.up[q]);
    out.uv.push(0.5, 1 - SIGN.white / 2 / high);
    out.tint.push(...(part === PART.coat ? [stripe, 0, 0] : [grey, grey, grey * 1.04]));
    out.part.push(part);
    out.hub.push(
      ...(part === PART.rotor ? [HUB - MIDDLE, 0] : part === PART.tail ? [TAIL[0] - MIDDLE, TAIL[1] - low] : [0, 0]),
    );
  });
}
const made = new Document(),
  buffer = made.createBuffer(),
  skin = made
    .createMaterial("skin")
    .setBaseColorTexture(made.createTexture("skin").setImage(picture).setMimeType("image/webp")),
  prim = made.createPrimitive().setMaterial(skin);
made.createExtension(EXTTextureWebP).setRequired(true);
const attrs: [string, GLTF.AccessorType, number[]][] = [
  ["POSITION", "VEC3", out.at],
  ["NORMAL", "VEC3", out.up],
  ["TEXCOORD_0", "VEC2", out.uv],
  ["_TINT", "VEC3", out.tint],
  ["_PART", "SCALAR", out.part],
  ["_HUB", "VEC2", out.hub],
];
for (const [is, type, array] of attrs)
  prim.setAttribute(is, made.createAccessor().setType(type).setArray(Float32Array.from(array)).setBuffer(buffer));
made.createScene().addChild(made.createNode("body").setMesh(made.createMesh("body").addPrimitive(prim)));
await made.transform(weld(), reorder({ encoder: MeshoptEncoder }));
writeFileSync(to, await io.writeBinary(made));
const box = [0, 1, 2].map((q) => {
    const l = out.at.filter((_, k) => k % 3 === q);
    return [Math.min(...l), Math.max(...l)].map((v) => +v.toFixed(2));
  }),
  count = (p: number): number => out.part.filter((v) => v === p).length / 3;
console.log(
  `${kept.length} of ${all.length} triangles`,
  JSON.stringify(box),
  "hub",
  (HUB - MIDDLE).toFixed(2),
  "tail",
  (TAIL[0] - MIDDLE).toFixed(2),
  (TAIL[1] - low).toFixed(2),
  JSON.stringify(Object.fromEntries(Object.entries(PART).map(([k, v]) => [k, count(v)]))),
);
