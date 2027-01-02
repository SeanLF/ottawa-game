import { hash, smooth } from "../../../base/core/hash-noise.ts";
import { drawnAt, seat } from "./ground-sampling.ts";
import type { SHRUBS, Spot } from "./shrubs.ts";
import rules from "./thickets.json" with { type: "json" };

interface Sod {
  ground: Float32Array;
  n: number;
  tall: Float32Array;
}
const STEP = 2,
  [FROM, TO] = rules.slope.map((d) => Math.tan((d * Math.PI) / 180)),
  kinds = rules.kinds as {
    kind: (typeof SHRUBS)[number];
    upTo: number;
    high: [number, number];
    wide: [number, number];
  }[];
const within = ([a, b]: [number, number], t: number) => a + (b - a) * t;
export const thicket = (sod: Sod, x0: number, y0: number, room: (u: number, v: number) => number): Spot[] => {
  const { n, tall } = sod,
    found: { order: number; u: number; v: number }[] = [];
  for (let b = 1; b < n - 2; b += 1)
    for (let a = 1; a < n - 2; a += 1) {
      if (tall[b * n + a] < rules.drop) continue;
      const x = x0 + a * STEP,
        y = y0 + b * STEP,
        u = (a + 0.1 + 0.8 * hash(x, y * 1.7)) * STEP,
        v = (b + 0.1 + 0.8 * hash(x * 1.3, y)) * STEP,
        gx = (drawnAt(sod, u + 1, v) - drawnAt(sod, u - 1, v)) / 2,
        gy = (drawnAt(sod, u, v + 1) - drawnAt(sod, u, v - 1)) / 2,
        slope = Math.hypot(gx, gy),
        order = hash(x * 2.9, y * 3.7) - 0.9 * (smooth(x / rules.patch, y / rules.patch) - 0.5);
      if (slope > FROM && slope < TO && order < rules.share) found.push({ order, u, v });
    }
  return found
    .sort((p, q) => p.order - q.order)
    .flatMap(({ u, v }): Spot[] => {
      const x = x0 + u,
        y = y0 + v,
        pick = hash(x * 5.1, y * 4.3),
        size = hash(x * 3.3, y * 7.9),
        row = kinds.find((k) => pick < k.upTo) ?? kinds[0],
        high = within(row.high, size),
        wide = within(row.wide, size);
      if (room(u, v) < wide / 2) return [];
      const { z, gx, gy } = seat(sod, u, v, wide * 0.45);
      return [{ kind: row.kind, x, y, z, high, wide, turn: pick * 40, gx, gy }];
    })
    .slice(0, rules.most);
};
