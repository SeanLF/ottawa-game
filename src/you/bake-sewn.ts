import { stipple } from "../core/chance.ts";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { kameez, kurta, sari, turban } from "./drapes.ts";
import { packs, type RawBody, type RawShape } from "./packed.ts";
import rules from "./parts.json" with { type: "json" };
import { fileOf } from "./recipe.ts";

import rows from "./sewn.json" with { type: "json" };

interface Measured {
  hair: string;
  hand: string;
  top?: string;
  low?: string;
  strands?: number;
  cloth?: string;
  refs?: (number | null)[];
  [key: string]: unknown;
}
interface ClothRow {
  on: string;
  hands?: string;
  shoes?: string;
  cut: string;
  inks: string[];
  low?: string;
}
interface PaintSpec {
  tone: number;
  ink?: number;
  line?: number;
  low?: boolean;
}
type Paints = (u: number, v: number) => PaintSpec | null;
interface CutResult {
  shapes: Record<string, { t: number[][] }>;
  paints: Paints;
}
type CutFn = (shapes: Record<string, RawShape>, robe: Record<string, RawShape>, table: Measured) => CutResult;
interface PictureImage {
  data: Buffer;
  wide: number;
  high: number;
}
const [raw, folk, to, ...only] = process.argv.slice(2),
  FINE = 1024,
  LIGHT = [0.3, 0.59, 0.11];
const table: Record<string, Measured> = JSON.parse(readFileSync(`${folk}/${rows.from}.json`, "utf8")),
  bodies = new Map<string, RawBody>(),
  body = (id: string): RawBody => {
    let made = bodies.get(id);
    if (!made) {
      made = JSON.parse(readFileSync(`${raw}/${id}.json`, "utf8"));
      bodies.set(id, made!);
    }
    return made!;
  };
const cuts: Record<string, CutFn> = { kameez, kurta, sari, turban };
const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  bytes = (hex: string): number[] => [1, 3, 5].map((k) => Number.parseInt(hex.slice(k, k + 2), 16)),
  hexed = (c: number[]): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const weave = (x: number, y: number): number =>
  1 + 0.045 * (stipple(x, y >> 4, 1) + stipple(x >> 4, y, 2) - 1) + 0.03 * (stipple(x, y, 3) - 0.5);
const picture = async (id: string, kind: string): Promise<PictureImage> => {
  const { data, info } = await sharp(`${folk}/${rules.files}-${id}-${kind}.webp`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, wide: info.width, high: info.height };
};
const kept = async ({ data, wide, high }: PictureImage, file: string) =>
  sharp(data, { raw: { width: wide, height: high, channels: 3 } })
    .webp({ quality: 88, effort: 6 })
    .toFile(file);
const painted = (
  p: PictureImage,
  [x0, size]: [number, number],
  paints: Paints,
  inks: number[][],
  mark?: (x: number, y: number, s: PaintSpec | null, line?: number) => void,
): number[] => {
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = 0; y < FINE; y += 1)
    for (let x = 0; x < size; x += 1) {
      const s = paints((x + 0.5) / size, (y + 0.5) / FINE);
      if (!s) {
        mark?.(x, y, null);
        continue;
      }
      const line = s.line ?? 0,
        by = s.tone * weave(x, y),
        i = (y * p.wide + x0 + x) * 3;
      for (let d = 0; d < 3; d += 1) {
        const v = (inks[s.ink ?? 0][d] * (1 - line) + (inks[1]?.[d] ?? 0) * line) * by;
        p.data[i + d] = Math.min(255, Math.max(0, Math.round(v)));
      }
      if (!s.ink && line < 0.1) {
        for (let d = 0; d < 3; d += 1) sum[d] += p.data[i + d];
        count += 1;
      }
      mark?.(x, y, s, line);
    }
  return sum.map((v) => v / Math.max(1, count));
};
const out: Record<string, Measured> = { ...table };
const clothes: Record<string, ClothRow> = rows.clothes;
for (const [id, row] of Object.entries(clothes)) {
  if (only.length && !only.includes(id)) continue;
  const file = `${to}/${rules.files}-${id}`,
    solid = `${to}/${fileOf(id)}`;
  if (existsSync(solid)) throw new Error(`${solid} is there already and the page may read it: choose a new name`);
  const { shapes, off, way } = body(row.on);
  body(row.hands ?? row.on);
  const made = cuts[row.cut](shapes, body(row.shoes ?? row.hands ?? row.on).shapes, table[row.on]),
    inks = row.inks.map(bytes),
    measured = structuredClone(table[row.on]);
  await packs(
    {
      shapes: { hair: shapes.hair, loose: shapes.loose, neck: shapes.neck, ...made.shapes } as Record<string, RawShape>,
      off,
      way,
    },
    solid,
  );
  if (made.shapes.strands) {
    const from = await picture(row.on, "hair"),
      p = { wide: 2 * FINE + 512, high: FINE, data: Buffer.alloc((2 * FINE + 512) * FINE * 3) };
    for (let y = 0; y < FINE; y += 1)
      from.data.copy(p.data, y * p.wide * 3, y * from.wide * 3, (y * from.wide + FINE + 512) * 3);
    const locks = (x: number, y: number): number => from.data[((y >> 1) * from.wide + FINE + (x >> 1)) * 3] / 255,
      ink = inks[1],
      was = LIGHT.reduce((n, w, d) => n + w * bytes(measured.hair)[d], 0);
    for (let y = 0; y < FINE; y += 1)
      for (let x = 0; x < FINE; x += 1) {
        const m = locks(x, y),
          i = (y * p.wide + x) * 3;
        if (m > 0) {
          const by = LIGHT.reduce((n, w, d) => n + w * p.data[i + d], 0) / was;
          for (let d = 0; d < 3; d += 1)
            p.data[i + d] = Math.round(p.data[i + d] * (1 - m) + Math.min(255, ink[d] * by) * m);
        }
      }
    measured.hair = row.inks[1];
    for (let y = 512; y < FINE; y += 1) p.data.fill(255, (y * p.wide + FINE) * 3, (y * p.wide + FINE + 512) * 3);
    const tone = painted(p, [FINE + 512, FINE], made.paints, inks);
    Object.assign(measured, {
      strands: +tone.reduce((n, v, k) => n + linear(v / 255) * LIGHT[k], 0).toFixed(4),
      cloth: hexed(tone),
    });
    out[id] = measured;
    await kept(p, `${file}-hair.webp`);
    console.log(
      id,
      statSync(solid).size,
      statSync(`${file}-hair.webp`).size,
      Object.entries(made.shapes)
        .map(([k, m]) => `${k} ${m.t.length}`)
        .join(", "),
    );
    continue;
  }
  const p = await picture(row.hands!, "body"),
    strip = await picture(row.on, "body");
  for (let y = FINE; y < p.high; y += 1)
    for (let x = 0; x < p.wide; x += 1)
      for (let d = 0; d < 3; d += 1) p.data[(y * p.wide + x) * 3 + d] = strip.data[(y * strip.wide + x) * 3 + d];
  if (row.shoes) {
    const q = await picture(row.shoes, "body"),
      by = [0, 1, 2].map((d) => bytes(table[row.hands!].hand)[d] / bytes(table[row.shoes!].hand)[d]);
    for (let y = 0; y < 306; y += 1)
      for (let x = 0; x < FINE; x += 1) {
        const u = Math.min(x, FINE - 1 - x);
        if (u > 348 || u < (y < 195 ? 176 : 133)) continue;
        const i = (y * p.wide + x) * 3,
          s = ((512 + (y >> 1)) * p.wide + FINE + (x >> 1)) * 3,
          skin = q.data[s] / 255;
        for (let d = 0; d < 3; d += 1) p.data[i + d] = Math.min(255, q.data[i + d] * (1 + (by[d] - 1) * skin));
        if (!(x % 2 || y % 2)) p.data.fill(q.data[s], s, s + 3);
      }
  }
  const marks = (x: number, y: number, s: PaintSpec | null, line?: number): void => {
      if (x % 2 || y % 2) return;
      const i = ((y >> 1) * p.wide + FINE + (x >> 1)) * 3,
        j = (((y >> 1) + 512) * p.wide + FINE + (x >> 1)) * 3;
      if (!s) {
        p.data.fill(128, i, i + 3);
        return;
      }
      const dyes = s.ink ? 0 : 1 - (line ?? 0);
      p.data.fill(Math.round(127.5 + (s.low ? -127.5 : 127.5) * dyes), i, i + 3);
      p.data.fill(0, j, j + 3);
    },
    tone = painted(p, [0, FINE], made.paints, inks, marks),
    light = tone.reduce((n, v, k) => n + linear(v / 255) * LIGHT[k], 0);
  Object.assign(measured, {
    hand: table[row.hands!].hand,
    top: hexed(tone),
    low: row.low ?? hexed(tone),
    refs: [+light.toFixed(4), row.low ? null : +light.toFixed(4)],
  });
  out[id] = measured;
  await kept(p, `${file}-body.webp`);
  console.log(
    id,
    statSync(solid).size,
    statSync(`${file}-body.webp`).size,
    Object.entries(made.shapes)
      .map(([k, m]) => `${k} ${m.t.length}`)
      .join(", "),
  );
}
if (!only.length) {
  const name = `${to}/${rules.table}.json`;
  if (existsSync(name)) throw new Error(`${name} is there already`);
  writeFileSync(name, JSON.stringify(out));
} else writeFileSync(`${to}/some.json`, JSON.stringify(out));
