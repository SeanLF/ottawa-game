import rules from "./tunnel-cover.json" with { type: "json" };

interface Line {
  far: ArrayLike<number>;
  z: ArrayLike<number>;
  low: ArrayLike<number>;
  under: ArrayLike<boolean>;
}
export const covered = (low: number, z: number): boolean => low - z >= rules.roof;
const inner = ({ z, low, under }: Line): boolean[] => {
  const n = z.length,
    out = Array.from(under),
    open = (k: number): boolean => low[k] - z[k] <= rules.least;
  for (let k = 0; k < n; k += 1) if (out[k] && open(k) && !out[k - 1]) out[k] = false;
  for (let k = n - 1; k >= 0; k -= 1) if (out[k] && open(k) && !out[k + 1]) out[k] = false;
  return out;
};
export const sunk = (line: Line): Float64Array => {
  const { far, z, low } = line,
    n = z.length,
    deep = inner(line),
    room = Float64Array.from(deep, (d) => (d ? Infinity : 0)),
    need = Float64Array.from(deep, (d, k) => (d ? Math.max(0, rules.roof + rules.soil - (low[k] - z[k])) : 0)),
    pass = (k: number, from: number): void => {
      const drop = rules.slope * Math.abs(far[k] - far[from]);
      room[k] = Math.min(room[k], room[from] + drop);
      need[k] = Math.max(need[k], need[from] - drop);
    };
  for (let k = 1; k < n; k += 1) pass(k, k - 1);
  for (let k = n - 2; k >= 0; k -= 1) pass(k, k + 1);
  return Float64Array.from(z, (v, k) => v - Math.min(room[k], need[k]));
};
