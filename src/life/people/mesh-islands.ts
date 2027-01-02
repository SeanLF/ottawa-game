import type { Shell } from "./silhouette-check.ts";

export interface Wheel {
  x: number;
  y: number;
  z: number;
  r: number;
  wide: number;
}
interface Isle {
  low: [number, number, number];
  high: [number, number, number];
  corners: number[];
}
const GROUND = 0.03,
  ROUND = 0.06,
  SAME = 0.12,
  SMALL = 0.18;

export const islands = ({ at, index }: Shell): Isle[] => {
  const spots = new Map<string, number>(),
    up: number[] = [],
    n = at.length / 3;
  const root = (k: number): number => {
    let q = k;
    while (up[q] !== q) {
      up[q] = up[up[q]];
      q = up[q];
    }
    return q;
  };
  const of = Array.from({ length: n }, (_, k) => {
    const tag = [0, 1, 2].map((q) => Math.round(at[k * 3 + q] * 1000)).join(),
      first = spots.get(tag) ?? k;
    spots.set(tag, first);
    up.push(k);
    return first;
  });
  for (let k = 0; k < index.length; k += 3) for (const q of [1, 2]) up[root(of[index[k]])] = root(of[index[k + q]]);
  const out = new Map<number, Isle>();
  for (let k = 0; k < n; k += 1) {
    const own = root(of[k]),
      isle =
        out.get(own) ??
        ({ low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity], corners: [] } satisfies Isle);
    for (const q of [0, 1, 2] as const) {
      isle.low[q] = Math.min(isle.low[q], at[k * 3 + q]);
      isle.high[q] = Math.max(isle.high[q], at[k * 3 + q]);
    }
    isle.corners.push(k);
    out.set(own, isle);
  }
  return [...out.values()];
};
export const wheelsOf = (isles: readonly Isle[]): Wheel[] => {
  const floor = Math.min(...isles.map((i) => i.low[1])),
    found: Wheel[] = [];
  for (const { low, high } of isles) {
    const tall = high[1] - low[1],
      long = high[2] - low[2],
      r = tall / 2;
    if (low[1] > floor + GROUND || r < SMALL || Math.abs(tall - long) > ROUND) continue;
    const own: Wheel = {
        x: (low[0] + high[0]) / 2,
        y: (low[1] + high[1]) / 2,
        z: (low[2] + high[2]) / 2,
        r,
        wide: high[0] - low[0],
      },
      twin = found.find((w) => Math.sign(w.x) === Math.sign(own.x) && Math.abs(w.z - own.z) < SAME);
    if (!twin) found.push(own);
    else if (own.r > twin.r) Object.assign(twin, own, { wide: Math.max(own.wide, twin.wide) });
  }
  return found.sort((a, b) => b.z - a.z || a.x - b.x);
};
export const wheelAt = (wheels: readonly Wheel[], { low, high }: Isle): number =>
  wheels.findIndex((w) => {
    const reach = Math.max(
      ...[low[1], high[1]].flatMap((y) => [low[2], high[2]].map((z) => Math.hypot(y - w.y, z - w.z))),
    );
    const round =
      Math.abs(high[1] - low[1] - high[2] + low[2]) < ROUND &&
      Math.hypot((low[1] + high[1]) / 2 - w.y, (low[2] + high[2]) / 2 - w.z) < 0.04 &&
      high[1] - low[1] <= w.r * 2 + 0.01;
    return Math.abs((low[0] + high[0]) / 2 - w.x) < w.wide / 2 + 0.12 && (reach < w.r * 1.02 || round);
  });
