// @ts-nocheck
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { withWorks } from "../furniture/works.ts";
import models from "../placed/models.json" with { type: "json" };
import placed from "../placed/rows.json" with { type: "json" };
import { postsOf } from "../placed/rows.ts";

/** The real street as a festival has to know it: walls, everything that stands there as circles, what is paved, and the height of the ground. */
export const CELL = 128;
const floats = (text) => {
  const b = Buffer.from(text, "base64"),
    a = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return (size) => Array.from({ length: a.length / size }, (_, k) => Array.from(a.subarray(k * size, (k + 1) * size)));
};
const picture = async (text) => {
  const { data, info } = await sharp(Buffer.from(text.split(",")[1], "base64"))
    .raw()
    .toBuffer({ resolveWithObject: true });
  return (x, y) => {
    const at = (v, n) => Math.min(n - 1, Math.floor((v / CELL - Math.floor(v / CELL)) * n)),
      o = (at(y, info.height) * info.width + at(x, info.width)) * info.channels;
    return data.subarray(o, o + 3);
  };
};
export const cityAt = (kit, address) => {
  const read = (file) => JSON.parse(readFileSync(`${kit}/${file}`, "utf8")),
    stock = withWorks(read("furniture-7.json")),
    fences = read("fences-3.json").rows,
    known = new Map();
  const load = async (i, j) => {
    const cell = `${i},${j}`,
      d = await (await fetch(`${address}/tile/${i}/${j}`)).json(),
      posts = [],
      solid = Buffer.from(d.solid, "base64"),
      ground = floats(d.ground)(1).flat(),
      n = d.n;
    for (const [, , , ...cm] of fences[cell] ?? []) {
      let [x, y] = [i * CELL, j * CELL];
      const line = [];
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
      house: (x, y) => {
        const k = Math.floor(y - j * CELL) * CELL + Math.floor(x - i * CELL);
        return ((solid[k >> 3] >> (7 - (k & 7))) & 1) === 1;
      },
      height: (x, y) => {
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
    cell: (i, j) => {
      const key = `${i},${j}`,
        had = known.get(key) ?? load(i, j);
      known.set(key, had);
      return had;
    },
    placed: placed.flatMap((row) => postsOf(row, models[row.model]).map(({ x, y, r }) => [x, y, r + 0.1])),
  };
};
