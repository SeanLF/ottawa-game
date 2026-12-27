interface Plot {
  i: number;
  j: number;
  n: number;
  ground: Float32Array;
}
export interface Field {
  data: Float32Array;
  side: number;
  x: number;
  y: number;
  wide: number;
}
export const fieldOf = (plots: readonly Plot[], cell: number): Field => {
  const i0 = Math.min(...plots.map((p) => p.i)),
    j0 = Math.min(...plots.map((p) => p.j)),
    many = Math.max(...plots.map((p) => Math.max(p.i - i0, p.j - j0))) + 1,
    step = plots[0].n - 1,
    side = many * step,
    data = new Float32Array(side * side);
  for (const { i, j, n, ground } of plots)
    for (let y = 0; y < step; y += 1)
      for (let x = 0; x < step; x += 1) {
        const o = y * n + x,
          row = side - 1 - ((j - j0) * step + y);
        data[row * side + (i - i0) * step + x] = (ground[o] + ground[o + 1] + ground[o + n] + ground[o + n + 1]) / 4;
      }
  return { data, side, x: i0 * cell, y: j0 * cell, wide: many * cell };
};
