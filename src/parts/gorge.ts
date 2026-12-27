// @ts-nocheck
// The ground of the page round Sappers' Bridge and Dufferin Bridge, for bridges.ts: gorge.json has the heights every two metres from its corner on, row by row to the north.
// usage: node src/parts/gorge.ts <grow> <gorge.json>
import { readFileSync, writeFileSync } from "node:fs";

const [grow, out] = process.argv.slice(2),
  CELL = 128,
  STEP = 2,
  X0 = 70,
  Y0 = 366,
  N = 58,
  M = 62,
  blocks = new Map();
const block = (i, j) => {
  const key = `${i}_${j}`;
  if (!blocks.has(key)) {
    const d = JSON.parse(readFileSync(`${grow}/cache/t35_${key}.json`, "utf8")),
      raw = Buffer.from(d.ground, "base64");
    blocks.set(key, { n: d.n, z: (k) => raw.readFloatLE(k * 4) });
  }
  return blocks.get(key);
};
const corner = (x, y) => {
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL),
    { n, z } = block(i, j);
  return Number(z(((y - j * CELL) / STEP) * n + (x - i * CELL) / STEP).toFixed(2));
};
writeFileSync(
  out,
  `${JSON.stringify({ x: X0, y: Y0, n: N, z: Array.from({ length: N * M }, (_, k) => corner(X0 + (k % N) * STEP, Y0 + Math.floor(k / N) * STEP)) })}\n`,
);
