import { hash } from "../green/chance.ts";

/** The file of one 2 km square: how many things each cell of 128 m holds, then where they stand, then what they are, and last how high trees stand in every 8 m, in tenths of a metre. `yards.py` in grow writes it. */
const SIDE = 2048;
export const CELL = 128;
const ACROSS = SIDE / CELL,
  FINE = 16,
  GRAIN = 8,
  ROW = SIDE / GRAIN;
export interface Names {
  names: string[];
  trees: number;
  pieces: [a: number, b: number, count: number][];
}
export interface Thing {
  x: number;
  y: number;
  name: string;
  turn: number;
  a: number;
  b: number;
}
export interface Square {
  a: number;
  b: number;
  from: Uint32Array;
  at: Uint16Array;
  what: Uint8Array;
  crowns: Uint8Array;
}
export const square = (a: number, b: number, raw: ArrayBuffer): Square => {
  const cells = ACROSS * ACROSS,
    counts = new Uint16Array(raw, 0, cells),
    from = new Uint32Array(cells + 1);
  for (let k = 0; k < cells; k += 1) from[k + 1] = from[k] + counts[k];
  const many = from[cells];
  return {
    a,
    b,
    from,
    at: new Uint16Array(raw, cells * 2, many * 2),
    what: new Uint8Array(raw, cells * 2 + many * 4, many * 4),
    crowns: new Uint8Array(raw, cells * 2 + many * 8, ROW * ROW),
  };
};
export const squareOf = (i: number, j: number): [a: number, b: number] => [
  Math.floor(i / ACROSS),
  Math.floor(j / ACROSS),
];
export const thingsIn = (s: Square, names: readonly string[], i: number, j: number): Thing[] => {
  const cell = (j - s.b * ACROSS) * ACROSS + i - s.a * ACROSS,
    out: Thing[] = [];
  for (let k = s.from[cell]; k < s.from[cell + 1]; k += 1) {
    const [kind, turn, a, b] = s.what.subarray(k * 4, k * 4 + 4);
    out.push({
      x: s.a * SIDE + s.at[k * 2] / FINE,
      y: s.b * SIDE + s.at[k * 2 + 1] / FINE,
      name: names[kind],
      turn: (turn / 256) * Math.PI * 2,
      a,
      b,
    });
  }
  return out;
};
/** Trees that no list names but the laser saw: one in every 8 m under a crown, thinned where a wood stands. */
export const crownsIn = (s: Square, i: number, j: number, most: number): { x: number; y: number; high: number }[] => {
  const n = CELL / GRAIN,
    u0 = (i - s.a * ACROSS) * n,
    v0 = (j - s.b * ACROSS) * n,
    out: { x: number; y: number; high: number; luck: number }[] = [];
  for (let v = v0; v < v0 + n; v += 1)
    for (let u = u0; u < u0 + n; u += 1) {
      const high = s.crowns[v * ROW + u] / 10,
        x = s.a * SIDE + u * GRAIN,
        y = s.b * SIDE + v * GRAIN;
      if (high)
        out.push({
          x: x + 1.6 + 4.8 * hash(x + 0.3, y),
          y: y + 1.6 + 4.8 * hash(x, y + 0.7),
          high: high * (0.9 + 0.2 * hash(y, x)),
          luck: hash(x * 1.7, y * 2.3),
        });
    }
  return out
    .sort((a, b) => a.luck - b.luck)
    .slice(0, most)
    .map(({ x, y, high }) => ({ x, y, high }));
};
