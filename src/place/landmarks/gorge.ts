import { readFileSync, writeFileSync } from "node:fs";

const [grow, out] = process.argv.slice(2),
  CELL = 128,
  STEP = 2,
  X0 = 70,
  Y0 = 366,
  N = 58,
  M = 62,
  blocks = new Map<string, { n: number; z: (k: number) => number }>();
const block = (i: number, j: number) => {
  const key = `${i}_${j}`;
  if (!blocks.has(key)) {
    const d = JSON.parse(readFileSync(`${grow}/cache/t35_${key}.json`, "utf8")),
      raw = Buffer.from(d.ground, "base64");
    blocks.set(key, { n: d.n, z: (k: number) => raw.readFloatLE(k * 4) });
  }
  const found = blocks.get(key);
  if (!found) throw new Error("no block");
  return found;
};
const corner = (x: number, y: number) => {
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL),
    { n, z } = block(i, j);
  return Number(z(((y - j * CELL) / STEP) * n + (x - i * CELL) / STEP).toFixed(2));
};
writeFileSync(
  out,
  `${JSON.stringify({ x: X0, y: Y0, n: N, z: Array.from({ length: N * M }, (_, k) => corner(X0 + (k % N) * STEP, Y0 + Math.floor(k / N) * STEP)) })}\n`,
);
