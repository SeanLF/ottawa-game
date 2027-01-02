import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { Document, type GLTF, NodeIO, VertexLayout } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { reorder, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

interface ModelRow {
  name: string;
  file: string;
  by: string;
  called: string;
  licence: string;
  ahead: [number, number];
  span: number;
  lift: number;
  drop: string[];
  gear: string[];
  blade: string[];
  glass: string[];
  small: string[];
  greys?: Record<string, number>;
}
interface Tile {
  image: string | Uint8Array | null;
  w: number;
  h: number;
  x: number;
  y: number;
}
interface Take {
  name: string;
  at: number[];
  up: number[];
  uv: number[];
  picture: Uint8Array | null;
  color: number[];
  glass: boolean;
  part: number;
}
interface Built {
  at: number[];
  up: number[];
  uv: number[];
  tint: number[];
  part: number[];
  hub: number[];
}
const VERSION = 1,
  WIDE = 2048,
  EDGE = 6,
  WHITE = 32,
  PART = { hull: 0, blade: 3, gear: 4 };
const [from, to] = process.argv.slice(2),
  rows: ModelRow[] = JSON.parse(readFileSync(new URL("models.json", import.meta.url), "utf8")),
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setVertexLayout(VertexLayout.SEPARATE);
await MeshoptEncoder.ready;
const any = (list: string[], name: string): boolean => list.some((p) => new RegExp(p).test(name));
const sheet = async (used: { image: string | Uint8Array; half: boolean }[]) => {
  const all: Tile[] = [];
  for (const { image, half } of used) {
    const { width, height } = await sharp(image).metadata(),
      flat = (await sharp(image).stats()).channels.slice(0, 3).every((c) => c.stdev < 2),
      k = flat ? 16 / width : half ? 0.5 : 1;
    all.push({ image, w: Math.round(width * k), h: Math.round(height * k), x: 0, y: 0 });
  }
  all.push({ image: null, w: WHITE, h: WHITE, x: 0, y: 0 });
  const order = all.map((_, k) => k).sort((a, b) => all[b].h - all[a].h),
    wide = all.length < 3 ? 1024 + EDGE * 4 + WHITE : WIDE + EDGE * 4;
  let x = 0,
    y = 0,
    row = 0;
  for (const k of order) {
    const { w, h } = all[k],
      W = w + EDGE * 2,
      H = h + EDGE * 2;
    if (x + W > wide) {
      x = 0;
      y += row;
      row = 0;
    }
    Object.assign(all[k], { x: x + EDGE, y: y + EDGE });
    x += W;
    row = Math.max(row, H);
  }
  const high = y + row,
    grow = { top: EDGE, bottom: EDGE, left: EDGE, right: EDGE, extendWith: "copy" as const };
  const layers = await Promise.all(
    all.map(async (a) => ({
      input: a.image
        ? await sharp(await sharp(a.image).flatten({ background: "#b8b8b8" }).resize(a.w, a.h).png().toBuffer())
            .extend(grow)
            .png()
            .toBuffer()
        : await sharp({ create: { width: a.w + EDGE * 2, height: a.h + EDGE * 2, channels: 3, background: "#fff" } })
            .png()
            .toBuffer(),
      left: a.x - EDGE,
      top: a.y - EDGE,
    })),
  );
  return {
    places: all.map((a) => [a.x / wide, a.y / high, a.w / wide, a.h / high]),
    image: await sharp({ create: { width: wide, height: high, channels: 3, background: "#b8b8b8" } })
      .composite(layers)
      .webp({ quality: 88 })
      .toBuffer(),
    wide,
    high,
  };
};
for (const row of rows) {
  const doc = await io.read(`${from}/${readdirSync(from).find((f) => f.startsWith(row.file))}`),
    [fx, fz] = row.ahead,
    takes: Take[] = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(),
      name = node.getName().replace(/-FACES$/, "");
    if (!mesh || any(row.drop, name)) continue;
    const m = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(),
        pos = p.getAttribute("POSITION")!,
        nor = p.getAttribute("NORMAL"),
        tex = p.getAttribute("TEXCOORD_0"),
        idx = p.getIndices(),
        n = idx?.getCount() ?? pos.getCount(),
        at = [],
        up = [],
        uv = [];
      const flip =
        m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) <
        0;
      for (let k = 0; k < n; k += 1) {
        const j = flip ? k - (k % 3) + [0, 2, 1][k % 3] : k,
          i = idx ? idx.getScalar(j) : j,
          a = pos.getElement(i, []),
          b = nor?.getElement(i, []) ?? [0, 1, 0],
          w = [0, 1, 2].map((r) => m[r] * a[0] + m[4 + r] * a[1] + m[8 + r] * a[2] + m[12 + r]),
          v = [0, 1, 2].map((r) => m[r] * b[0] + m[4 + r] * b[1] + m[8 + r] * b[2]),
          long = Math.hypot(...v) || 1;
        at.push(w[0] * fx + w[2] * fz, w[1], -w[0] * fz + w[2] * fx);
        up.push((v[0] * fx + v[2] * fz) / long, v[1] / long, (-v[0] * fz + v[2] * fx) / long);
        uv.push(...(tex?.getElement(i, []) ?? [0, 0]));
      }
      const base = mat?.getBaseColorFactor() ?? [1, 1, 1, 1],
        grey = row.greys?.[String(+base[0].toFixed(2))];
      takes.push({
        name,
        at,
        up,
        uv,
        picture: mat?.getBaseColorTexture()?.getImage() ?? null,
        color:
          grey === undefined
            ? base[3] < 0.9 && !any(row.glass, name)
              ? [0.02, 0.03, 0.04]
              : base.slice(0, 3)
            : [grey * 0.93, grey, grey * 1.06],
        glass: any(row.glass, name),
        part: any(row.blade, name) ? PART.blade : any(row.gear, name) ? PART.gear : PART.hull,
      });
    }
  }
  const range = (list: Pick<Take, "at">[], q: number): [number, number] =>
    list.reduce<[number, number]>(
      ([a, b], t) => {
        for (let k = q; k < t.at.length; k += 3) {
          a = Math.min(a, t.at[k]);
          b = Math.max(b, t.at[k]);
        }
        return [a, b];
      },
      [Infinity, -Infinity],
    );
  const [z0, z1] = range(takes, 2),
    size = row.span / (z1 - z0),
    mid = (z0 + z1) / 2,
    [x0, x1] = range(takes, 0),
    [y0] = range(takes, 1),
    middle = (x0 + x1) / 2,
    { lift } = row;
  for (const t of takes)
    for (let k = 0; k < t.at.length; k += 3) {
      t.at[k] = (t.at[k] - middle) * size;
      t.at[k + 1] = (t.at[k + 1] - y0) * size + lift;
      t.at[k + 2] = (t.at[k + 2] - mid) * size;
    }
  const blades = takes.filter((t) => t.part === PART.blade),
    hubs = blades.filter((t) => /^Cylinder02/.test(t.name)),
    hub = hubs.length
      ? [1, 2].map((q) => {
          const [a, b] = range(hubs, q);
          return (a + b) / 2;
        })
      : [0, 0];
  const pictures = [...new Set(takes.flatMap((t) => (t.picture ? [t.picture] : [])))],
    { places, image, wide, high } = await sheet(
      pictures.map((p) => ({
        image: p,
        half: pictures.length > 3 && !takes.some((t) => t.picture === p && any(row.small, t.name)),
      })),
    );
  const out = new Document(),
    buffer = out.createBuffer(),
    scene = out.createScene(),
    skin = out
      .createMaterial("skin")
      .setBaseColorTexture(out.createTexture("skin").setImage(image).setMimeType("image/webp"));
  out.createExtension(EXTTextureWebP).setRequired(true);
  const say: string[] = [];
  const groups: [string, Take[]][] = [
    ["body", takes.filter((t) => !t.glass)],
    ["glass", takes.filter((t) => t.glass)],
  ];
  for (const [title, list] of groups) {
    if (!list.length) continue;
    const all: Built = { at: [], up: [], uv: [], tint: [], part: [], hub: [] };
    for (const t of list) {
      const [px, py, pw, ph] = places[t.picture ? pictures.indexOf(t.picture) : places.length - 1],
        n = t.at.length / 3;
      for (let k = 0; k < t.at.length; k += 1) {
        all.at.push(t.at[k]);
        all.up.push(t.up[k]);
      }
      for (let k = 0; k < n; k += 1) {
        const u = Math.max(0, Math.min(1, t.uv[k * 2])),
          v = Math.max(0, Math.min(1, t.uv[k * 2 + 1]));
        all.uv.push(px + (t.picture ? u : 0.5) * pw, py + (t.picture ? v : 0.5) * ph);
        all.tint.push(...t.color);
        all.part.push(t.part);
        all.hub.push(...(t.part === PART.blade ? hub : [0, 0]));
      }
    }
    const prim = out.createPrimitive().setMaterial(skin);
    const attrs: [string, GLTF.AccessorType, number[]][] = [
      ["POSITION", "VEC3", all.at],
      ["NORMAL", "VEC3", all.up],
      ["TEXCOORD_0", "VEC2", all.uv],
      ["_TINT", "VEC3", all.tint],
      ["_PART", "SCALAR", all.part],
      ["_HUB", "VEC2", all.hub],
    ];
    for (const [is, type, array] of attrs)
      prim.setAttribute(is, out.createAccessor().setType(type).setArray(Float32Array.from(array)).setBuffer(buffer));
    scene.addChild(out.createNode(title).setMesh(out.createMesh(title).addPrimitive(prim)));
    say.push(
      `${title}: ${all.at.length / 9} triangles, ${JSON.stringify([0, 1, 2].map((q) => range([all], q).map((v) => +v.toFixed(2))))}`,
    );
  }
  await out.transform(weld(), reorder({ encoder: MeshoptEncoder }));
  const file = `${to}/plane-${VERSION}-${row.name}.glb`;
  writeFileSync(file, await io.writeBinary(out));
  console.log(
    row.name,
    `${wide}x${high}`,
    `${(readFileSync(file).length / 1e6).toFixed(2)} MB`,
    "hub",
    hub.map((v) => v.toFixed(2)).join(),
    say.join("; "),
  );
}
