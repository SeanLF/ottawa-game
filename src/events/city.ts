import { readFileSync } from "node:fs";
import sharp from "sharp";
import { withWorks } from "../furniture/works.ts";
import models from "../placed/models.json" with { type: "json" };
import placed from "../placed/rows.json" with { type: "json" };
import { type Model, postsOf, type Row } from "../placed/rows.ts";

export const CELL = 128;
const floats = (text: string) => {
  const b = Buffer.from(text, "base64"),
    a = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return (size: number): number[][] =>
    Array.from({ length: a.length / size }, (_, k) => Array.from(a.subarray(k * size, (k + 1) * size)));
};
const picture = async (text: string): Promise<(x: number, y: number) => Buffer> => {
  const { data, info } = await sharp(Buffer.from(text.split(",")[1], "base64"))
    .raw()
    .toBuffer({ resolveWithObject: true });
  return (x: number, y: number) => {
    const at = (v: number, n: number) => Math.min(n - 1, Math.floor((v / CELL - Math.floor(v / CELL)) * n)),
      o = (at(y, info.height) * info.width + at(x, info.width)) * info.channels;
    return data.subarray(o, o + 3);
  };
};
interface Tile {
  solid: string;
  ground: string;
  trees: string;
  walls: string;
  mask: string;
  drive: string;
  n: number;
}
export interface Cell {
  walls: number[][];
  posts: number[][];
  paved: (x: number, y: number) => Buffer;
  drive: (x: number, y: number) => Buffer;
  house: (x: number, y: number) => boolean;
  height: (x: number, y: number) => number;
}
export const cityAt = (kit: string, address: string) => {
  const read = (file: string) => JSON.parse(readFileSync(`${kit}/${file}`, "utf8")),
    stock = withWorks(read("furniture-7.json")),
    fences: Record<string, number[][]> = read("fences-3.json").rows,
    known = new Map<string, Promise<Cell>>();
  const load = async (i: number, j: number): Promise<Cell> => {
    const cell = `${i},${j}`,
      d: Tile = await (await fetch(`${address}/tile/${i}/${j}`)).json(),
      posts: number[][] = [],
      solid = Buffer.from(d.solid, "base64"),
      ground = floats(d.ground)(1).flat(),
      n = d.n;
    for (const [, , , ...cm] of fences[cell] ?? []) {
      let [x, y] = [i * CELL, j * CELL];
      const line: number[][] = [];
      for (let k = 0; k < cm.length; k += 2) {
        x += cm[k] / 100;
        y += cm[k + 1] / 100;
        line.push([x, y]);
      }
      line.slice(1).forEach((b, k) => {
        const a = line[k],
          many = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
        for (let q = 0; q < many; q += 1)
          posts.push([a[0] + ((b[0] - a[0]) * q) / (many - 1), a[1] + ((b[1] - a[1]) * q) / (many - 1), 0.3]);
      });
    }
    posts.push(...floats(d.trees)(6).map((t) => [t[0], t[1], 0.7]));
    for (const [kind, x, y, face] of stock.rows[cell] ?? [])
      for (const [o, s, r] of stock.kinds[kind].solid)
        posts.push([x + Math.cos(face) * o - Math.sin(face) * s, y + Math.sin(face) * o + Math.cos(face) * s, r + 0.1]);
    return {
      walls: floats(d.walls)(8)
        .filter((w) => w[4] < 4 && w[5] > 3)
        .map((w) => w.slice(0, 4)),
      posts,
      paved: await picture(d.mask),
      drive: await picture(d.drive),
      house: (x: number, y: number) => {
        const k = Math.floor(y - j * CELL) * CELL + Math.floor(x - i * CELL);
        return ((solid[k >> 3] >> (7 - (k & 7))) & 1) === 1;
      },
      height: (x: number, y: number) => {
        const u = (x - i * CELL) / 2,
          v = (y - j * CELL) / 2,
          a = Math.min(n - 2, Math.floor(u)),
          b = Math.min(n - 2, Math.floor(v)),
          p = u - a,
          q = v - b,
          o = b * n + a;
        return (
          (ground[o] * (1 - p) + ground[o + 1] * p) * (1 - q) + (ground[o + n] * (1 - p) + ground[o + n + 1] * p) * q
        );
      },
    };
  };
  return {
    cell: (i: number, j: number) => {
      const key = `${i},${j}`,
        had = known.get(key) ?? load(i, j);
      known.set(key, had);
      return had;
    },
    placed: (placed as Row[]).flatMap((row) =>
      postsOf(row, (models as Record<string, Pick<Model, "wide" | "long">>)[row.model]).map(({ x, y, r }) => [
        x,
        y,
        r + 0.1,
      ]),
    ),
  };
};
