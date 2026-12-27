import { writeFileSync } from "node:fs";
import { track } from "./course.ts";

/** Reads the ground under both edges of the track every two metres: `node src/icecross/ground-bake.ts <file to write>` with the city data server up. */
const CITY = "http://127.0.0.1:8318",
  CELL = 128,
  blocks = new Map<string, Promise<{ n: number; ground: Float32Array; levels: Float32Array | null }>>(),
  floats = (s: string): Float32Array => new Float32Array(Uint8Array.fromBase64(s).buffer);
const block = (i: number, j: number) => {
  const key = `${i}/${j}`,
    had =
      blocks.get(key) ??
      fetch(`${CITY}/tile/${key}`)
        .then((r) => r.json())
        .then((t: { n: number; ground: string; levels?: string }) => ({
          n: t.n,
          ground: floats(t.ground),
          levels: t.levels ? floats(t.levels) : null,
        }));
  blocks.set(key, had);
  return had;
};
const ground = async (x: number, y: number): Promise<number> => {
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL),
    { n, ground: G, levels } = await block(i, j),
    u = (x - i * CELL) / 2,
    v = (y - j * CELL) / 2,
    still = levels?.[Math.round(v) * n + Math.round(u)];
  if (still !== undefined && !Number.isNaN(still)) return still;
  const a = Math.min(n - 2, Math.floor(u)),
    b = Math.min(n - 2, Math.floor(v)),
    p = u - a,
    q = v - b,
    o = b * n + a;
  return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + n] * (1 - p) + G[o + n + 1] * p) * q;
};
const rows: number[][] = [];
for (let s = 0; s <= track.long; s += 2) {
  const { half } = track.at(s),
    row: number[] = [];
  for (const d of [half + 0.2, 0, -half - 0.2]) row.push(Math.round((await ground(...track.spot(s, d))) * 100) / 100);
  rows.push(row);
}
writeFileSync(process.argv[2], `${JSON.stringify(rows)}\n`);
