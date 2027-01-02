import { readFileSync } from "node:fs";
import sharp from "sharp";
import type { Tile } from "../../base/contracts/answers.ts";
import { footed } from "../../checks/feet.ts";
import { layGrid } from "../../place/ground/city-blocks/paving-areas.ts";
import { terraceAt } from "../../place/ground/terraces/index.ts";
import { edgesOf, rows as terraces } from "../../place/ground/terraces/terrace-heights.ts";
import { withWorks } from "../../place/street/furniture/construction-works.ts";
import type { Fences } from "../../place/street/furniture/fences.ts";
import feet from "../../place/street/props/feet-1.json" with { type: "json" };
import placed from "../../place/street/props/prop-rows.json" with { type: "json" };
import { postsOf, type Row } from "../../place/street/props/prop-rows.ts";

export const CELL = 128;
const EDGE = 8,
  BESIDE = 0.4;
const terraceWalls = terraces
  .flatMap(({ file }) => {
    const e = edgesOf(file);
    return Array.from({ length: e.length / EDGE }, (_, k) => e.slice(k * EDGE, k * EDGE + 4));
  })
  .flatMap(([ax, ay, bx, by]) => [
    [ax, ay, BESIDE],
    [bx, by, BESIDE],
  ]);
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
    fences: Fences = read("fences-3.json"),
    known = new Map<string, Promise<Cell>>();
  const load = async (i: number, j: number): Promise<Cell> => {
    const cell = `${i},${j}`,
      d: Tile = await (await fetch(`${address}/tile/${i}/${j}`)).json(),
      posts: number[][] = [],
      solid = Buffer.from(d.solid, "base64"),
      n = d.n,
      ground = layGrid(Float32Array.from(floats(d.ground)(1).flat()), n, i * CELL, j * CELL, "today");
    for (const [, , , ...cm] of fences.rows[cell] ?? []) {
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
    posts.push(...footed(stock.kinds, stock.rows[cell] ?? []).map(({ x, y, r }) => [x, y, r + 0.1]));
    posts.push(...terraceWalls.filter(([x, y]) => Math.floor(x / CELL) === i && Math.floor(y / CELL) === j));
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
        const step = terraceAt(x, y);
        if (step !== null) return step;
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
      postsOf(row, (feet as Record<string, number[][]>)[row.model]).map(({ x, y, r }) => [x, y, r + 0.1]),
    ),
  };
};
