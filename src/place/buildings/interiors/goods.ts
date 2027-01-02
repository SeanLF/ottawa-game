import type { Put } from "./furnish.ts";
import table from "./goods.json" with { type: "json" };

export interface GoodsRow {
  on: string;
  kinds: string[];
  goods: string[];
  spots: number[][];
  tints?: string[];
}
const SIZES: Record<string, number[]> = table.sizes,
  ROWS: readonly GoodsRow[] = table.rows as GoodsRow[];
export const rows: readonly GoodsRow[] = ROWS;
const mix = (seed: number, k: number): number => {
  let h = (seed * 1103515245 + k * 12345 + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
};
const colour = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16) / 255,
  Number.parseInt(hex.slice(3, 5), 16) / 255,
  Number.parseInt(hex.slice(5, 7), 16) / 255,
];
export const goodsOf = (f: Put, row: GoodsRow, seed: number): Put[] => {
  const out: Put[] = [],
    base = mix(seed, Math.round((f.x * 31 + f.y * 17 + f.z * 7) * 100)),
    c = Math.cos(f.turn + Math.PI / 2),
    s = Math.sin(f.turn + Math.PI / 2);
  for (const [i, [sx, sz, top, turn = 0]] of row.spots.entries()) {
    const k = base + i,
      id = row.goods[k % row.goods.length],
      size = SIZES[id];
    if (!size) continue;
    const a = Math.abs(Math.cos(turn)),
      b = Math.abs(Math.sin(turn)),
      halfX = (a * size[0] + b * size[2]) / 2,
      halfZ = (b * size[0] + a * size[2]) / 2;
    if (Math.abs(sx) + halfX > f.w / 2 + 1e-6 || Math.abs(sz) + halfZ > f.d / 2 + 1e-6) continue;
    out.push({
      id,
      x: f.x + sx * c + sz * s,
      y: f.y + sx * s - sz * c,
      z: f.z + top,
      turn: f.turn + turn,
      r: Math.max(size[0], size[2]) / 2,
      w: size[0],
      d: size[2],
      goods: true,
      ...(row.tints ? { tint: colour(row.tints[k % row.tints.length]) } : {}),
    });
  }
  return out;
};
export const goodsFor = (kind: string, group: string, puts: readonly Put[], seed: number): Put[] => {
  const tags = new Set([kind, group].filter(Boolean)),
    out: Put[] = [];
  for (const p of puts)
    for (const row of ROWS)
      if (row.on === p.id && (row.kinds.includes("*") || row.kinds.some((k) => tags.has(k))))
        out.push(...goodsOf(p, row, seed));
  return out;
};
