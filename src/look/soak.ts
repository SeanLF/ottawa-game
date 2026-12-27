import rows from "./walls.json" with { type: "json" };

export const BLOCK = 128,
  SLOTS = 16;
export const slotOf = (i: number, j: number): [a: number, b: number] => [
  ((i % SLOTS) + SLOTS) % SLOTS,
  ((j % SLOTS) + SLOTS) % SLOTS,
];
export interface Crowns {
  rows: Float32Array;
  count: number;
}
const ROW = 8,
  THICK = 210;

export const tallOf = (tops: Uint8Array, x0: number, y0: number, crowns?: Crowns): Uint8Array => {
  const out = new Uint8Array(BLOCK * BLOCK * 4);
  for (let k = 0; k < tops.length; k += 1) out[k * 4] = tops[k];
  for (let t = 0; t < (crowns?.count ?? 0); t += 1) {
    const [x, y, , high, wide, , code] = crowns!.rows.subarray(t * ROW, t * ROW + ROW),
      dream = Math.floor(code) % 2,
      r = wide * 0.92,
      u = x - x0,
      v = y - y0;
    for (let b = Math.max(0, Math.floor(v - r)); b <= Math.min(BLOCK - 1, v + r); b += 1)
      for (let a = Math.max(0, Math.floor(u - r)); a <= Math.min(BLOCK - 1, u + r); a += 1) {
        const far = Math.hypot(a + 0.5 - u, b + 0.5 - v) / r,
          o = (b * BLOCK + a) * 4;
        if (far > 1 || out[o]) continue;
        out[o + 1] = Math.max(out[o + 1], Math.min(255, high * (1 - 0.35 * far * far)));
        out[o + 2 + dream] = Math.max(out[o + 2 + dream], THICK * (1 - 0.5 * far * far));
      }
  }
  return out;
};
export const landOf = (ground: Float32Array, n: number): Float32Array => {
  const m = n - 1,
    out = new Float32Array(m * m);
  for (let y = 0; y < m; y += 1)
    for (let x = 0; x < m; x += 1) {
      const o = y * n + x;
      out[y * m + x] = (ground[o] + ground[o + 1] + ground[o + n] + ground[o + n + 1]) / 4;
    }
  return out;
};
const PLAIN = [0.36, 0.32, 0.25],
  mean = new Map(rows.map((r) => [r.kind, r.col]));
const dyeOf = (kind: number, dye: number): number[] => {
  if (dye > -0.5) return mean.get(kind) ?? PLAIN;
  const d = -dye - 1;
  return [Math.floor(d / 65536), Math.floor((d % 65536) / 256), d % 256].map((v) => (v / 255) ** 2.2);
};
export const paintOf = (
  x0: number,
  y0: number,
  walls: { at: ArrayLike<number>; who: ArrayLike<number> } | null,
  lamps: ArrayLike<number> | null,
): Float32Array => {
  const n = BLOCK / 2,
    out = new Float32Array(n * n * 4);
  for (let k = 0; k < n * n; k += 1) out.set(PLAIN, k * 4);
  if (walls)
    for (let v = 0; v < walls.at.length / 3; v += 4) {
      const ax = walls.at[v * 3],
        ay = -walls.at[v * 3 + 2],
        bx = walls.at[v * 3 + 3],
        by = -walls.at[v * 3 + 5],
        long = Math.hypot(bx - ax, by - ay) || 1,
        nx = (by - ay) / long,
        ny = -(bx - ax) / long,
        col = dyeOf(Math.round(walls.who[v * 4 + 1] * 10), walls.who[v * 4 + 3]);
      for (let d = 0; d <= long; d += 1.4)
        for (const s of [-1.2, 0.4]) {
          const a = Math.floor((ax + ((bx - ax) * d) / long + nx * s - x0) / 2),
            b = Math.floor((ay + ((by - ay) * d) / long + ny * s - y0) / 2);
          if (a >= 0 && b >= 0 && a < n && b < n) out.set(col, (b * n + a) * 4);
        }
    }
  if (lamps)
    for (let k = 0; k < lamps.length; k += 16) {
      const u = (lamps[k + 12] - x0) / 2,
        v = (-lamps[k + 14] - y0) / 2,
        r = 4.5;
      for (let b = Math.max(0, Math.floor(v - r)); b <= Math.min(n - 1, v + r); b += 1)
        for (let a = Math.max(0, Math.floor(u - r)); a <= Math.min(n - 1, u + r); a += 1) {
          const g = Math.max(0, 1 - Math.hypot(a + 0.5 - u, b + 0.5 - v) / r);
          out[(b * n + a) * 4 + 3] += g * g;
        }
    }
  return out;
};
