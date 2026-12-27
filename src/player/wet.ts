export type Wet = (x: number, y: number) => number | null;
const CELL = 8,
  ROW = 9;
export const pool = (at: ArrayLike<number>, index: ArrayLike<number>): Wet => {
  const cells = new Map<string, number[]>();
  for (let k = 0; k + 2 < index.length; k += 3) {
    const [a, b, c] = [index[k] * ROW, index[k + 1] * ROW, index[k + 2] * ROW],
      xs = [at[a], at[b], at[c]],
      ys = [at[a + 1], at[b + 1], at[c + 1]];
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i += 1)
      for (let j = Math.floor(Math.min(...ys) / CELL); j <= Math.floor(Math.max(...ys) / CELL); j += 1) {
        const name = `${i},${j}`,
          had = cells.get(name);
        if (had) had.push(a, b, c);
        else cells.set(name, [a, b, c]);
      }
  }
  return (x, y) => {
    const near = cells.size ? cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) : undefined;
    if (near)
      for (let k = 0; k < near.length; k += 3) {
        const a = near[k],
          b = near[k + 1],
          c = near[k + 2],
          ex = at[b] - at[a],
          ey = at[b + 1] - at[a + 1],
          fx = at[c] - at[a],
          fy = at[c + 1] - at[a + 1],
          whole = ex * fy - ey * fx,
          px = x - at[a],
          py = y - at[a + 1],
          u = (px * fy - py * fx) / whole,
          v = (ex * py - ey * px) / whole;
        if (u >= 0 && v >= 0 && u + v <= 1)
          return at[a + 2] + (at[b + 2] - at[a + 2]) * u + (at[c + 2] - at[a + 2]) * v;
      }
    return null;
  };
};
