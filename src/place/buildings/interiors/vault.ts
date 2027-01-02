import type { Box } from "./blueprint.ts";
import type { Mason } from "./geometry-builder.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./triangle-buffer.ts";

interface Bay {
  at: number;
  radius: number;
}
export interface Vault {
  radius: number;
  spring: number;
  bays: readonly Bay[];
}
const COFFER = 1.5;
const ROUND = 30,
  ACROSS = 14,
  DEEP = 6;

const bayAt = ({ bays }: Vault, x: number): Bay | null => bays.find((b) => Math.abs(x - b.at) < b.radius) ?? null;
export const risesTo = (v: Vault, x: number, out: number): number => {
  const bay = bayAt(v, x),
    barrel = Math.abs(out) < v.radius ? Math.sqrt(v.radius ** 2 - out ** 2) : 0;
  return v.spring + Math.max(barrel, bay ? Math.sqrt(bay.radius ** 2 - (x - bay.at) ** 2) : 0);
};
const cuts = (v: Vault, x0: number, x1: number): number[] => {
  const all = v.bays.flatMap((b) =>
    Array.from({ length: ROUND + 1 }, (_, k) => b.at - b.radius * Math.cos((Math.PI * k) / ROUND)),
  );
  return [...new Set([x0, ...all, x1].map((x) => Math.round(x * 1e4) / 1e4))]
    .filter((x) => x >= x0 && x <= x1)
    .sort((a, b) => a - b);
};
export const barrel = (into: Mason, [x0, y0, x1, y1]: Box, foot: number, v: Vault, tint: Tint): void => {
  const mid = (y0 + y1) / 2,
    half = (y1 - y0) / 2,
    xs = cuts(v, x0, x1),
    low = (x: number): number => Math.asin(Math.min(1, (risesTo(v, x, v.radius) - v.spring) / v.radius));
  const angle = (x: number, k: number): number => {
    const a = low(x);
    return a + ((Math.PI - 2 * a) * k) / ACROSS;
  };
  into.sheet(
    xs.map((x) =>
      Array.from({ length: ACROSS + 1 }, (_, k): Spot => {
        const a = angle(x, k);
        return [x, mid + v.radius * Math.cos(a), foot + v.spring + v.radius * Math.sin(a)];
      }),
    ),
    tint,
    (j, k) => [xs[j] / COFFER, (angle(xs[j], k) * v.radius) / COFFER],
  );
  for (const b of v.bays)
    for (const s of [-1, 1]) {
      const arc = Array.from({ length: ROUND + 1 }, (_, k) => (Math.PI * k) / ROUND),
        rows = arc.map((a): Spot[] => {
          const x = b.at - b.radius * Math.cos(a),
            up = b.radius * Math.sin(a),
            inner = Math.sqrt(Math.max(0, v.radius ** 2 - up ** 2));
          return Array.from(
            { length: DEEP + 1 },
            (_, k): Spot => [x, mid + s * (half + ((inner - half) * k) / DEEP), foot + v.spring + up],
          );
        });
      into.sheet(rows, tint, (j, k) => [(arc[j] * b.radius) / COFFER, (rows[j][k][1] - mid) / COFFER]);
    }
};
export const underBays = (long: number, v: Vault, from: number, sign: 1 | -1): Point[] => {
  const heads = v.bays.map((b) => ({ at: (b.at - from) * sign, radius: b.radius })).sort((a, b) => b.at - a.at);
  return [
    [0, 0],
    [long, 0],
    [long, v.spring],
    ...heads.flatMap(({ at, radius }) =>
      Array.from({ length: ROUND + 1 }, (_, k): Point => {
        const a = (Math.PI * k) / ROUND;
        return [at + radius * Math.cos(a), v.spring + radius * Math.sin(a)];
      }),
    ),
    [0, v.spring],
  ];
};
export const underArch = (long: number, spring: number, radius: number): Point[] => [
  [0, 0],
  [long, 0],
  [long, spring],
  ...Array.from({ length: ROUND + 1 }, (_, k): Point => {
    const a = (Math.PI * k) / ROUND;
    return [long / 2 + radius * Math.cos(a), spring + radius * Math.sin(a)];
  }),
  [0, spring],
];
export const arcAt = (spring: number, high: number, wide: number, out: number): number => {
  const rise = high - spring,
    r = (rise ** 2 + (wide / 2) ** 2) / (2 * rise);
  return high - r + Math.sqrt(Math.max(0, r ** 2 - out ** 2));
};
