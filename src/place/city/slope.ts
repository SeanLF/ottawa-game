import { MathUtils } from "three";
import rules from "./slope.json" with { type: "json" };

const up = (degrees: number) => Math.cos((degrees * Math.PI) / 180);
export const lookOf = (degrees: number, drop: number): { slant: number; rock: number; snow: number } => {
  const n = up(degrees),
    {
      starts,
      bank,
      rock: [from, to],
      tall,
      snow: { full, none },
    } = rules;
  return {
    slant: 1 - MathUtils.smoothstep(n, up(bank), up(starts)),
    rock: (1 - MathUtils.smoothstep(n, up(to), up(from))) * MathUtils.smoothstep(drop, tall[0], tall[1]),
    snow: MathUtils.smoothstep(n, up(none), up(full)),
  };
};
const spread = (
  from: Float32Array,
  n: number,
  step: number,
  line: number,
  pick: (a: number, b: number) => number,
): Float32Array => {
  const out = new Float32Array(from.length),
    last = n - 1;
  for (let a = 0; a < n; a += 1)
    for (let b = 0; b < n; b += 1) {
      const o = a * line;
      let best = from[o + b * step];
      for (let k = -rules.window; k <= rules.window; k += 1) {
        const c = b + k;
        best = pick(
          best,
          c < 0
            ? 2 * from[o] - from[o - c * step]
            : c > last
              ? 2 * from[o + last * step] - from[o + (2 * last - c) * step]
              : from[o + c * step],
        );
      }
      out[o + b * step] = best;
    }
  return out;
};
export const drops = (ground: Float32Array, n: number): Float32Array => {
  const over = (pick: (a: number, b: number) => number) => spread(spread(ground, n, 1, n, pick), n, n, 1, pick),
    high = over(Math.max),
    low = over(Math.min);
  return high.map((h, k) => h - low[k]);
};
