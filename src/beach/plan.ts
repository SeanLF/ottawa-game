import { hash } from "../green/chance.ts";
import rules from "./beach.json" with { type: "json" };
import { type Beach, inside, type Point, toWater } from "./shore.ts";

/** Who and what is on a beach, worked out from its outline alone. Everything has a `luck`: it is there as soon as the beach is busier than that. */
interface Towel {
  x: number;
  y: number;
  turn: number;
  tone: number;
  who: "lies" | "sits" | null;
  seed: number;
}
interface Group {
  x: number;
  y: number;
  face: number;
  luck: number;
  canvas: number | null;
  high: number;
  towels: Towel[];
}
interface Swimmer {
  x: number;
  y: number;
  face: number;
  deep: number;
  luck: number;
  seed: number;
}
export interface Stroll {
  line: Point[];
  long: number;
  from: number;
  pace: number;
  luck: number;
  seed: number;
}
export interface Plan {
  groups: Group[];
  swimmers: Swimmer[];
  strolls: Stroll[];
}
const GRID = 6.2,
  SLOPE = 0.1,
  WADE = [1.6, 13],
  hours = rules.hours,
  months: Record<string, number> = rules.months;
/** How full the beach is, 0 to 1. */
export const busy = (month: number, hour: number, free: boolean, rain: number): number => {
  const h = ((hour % 24) + 24) % 24,
    k = Math.floor(h),
    by = hours[k] + (hours[(k + 1) % 24] - hours[k]) * (h - k);
  return (months[month] ?? 0) * by * (free ? 1 : rules.work) * (rain > 0.1 ? rules.rain : 1);
};
const along = (line: readonly Point[], s: number): { x: number; y: number; ux: number; uy: number } => {
  let left = Math.max(0, s);
  for (let k = 1; k < line.length; k += 1) {
    const [ax, ay] = line[k - 1],
      [bx, by] = line[k],
      long = Math.hypot(bx - ax, by - ay);
    if (left <= long || k === line.length - 1) {
      const u = long ? Math.min(1, left / long) : 0;
      return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, ux: (bx - ax) / (long || 1), uy: (by - ay) / (long || 1) };
    }
    left -= long;
  }
  return { x: line[0][0], y: line[0][1], ux: 1, uy: 0 };
};
const lengthOf = (line: readonly Point[]): number =>
  line.reduce((a, [x, y], k) => a + (k ? Math.hypot(x - line[k - 1][0], y - line[k - 1][1]) : 0), 0);
export const planOf = (beach: Beach, taken: readonly { x: number; y: number; r: number }[]): Plan => {
  const xs = beach.sand.map((p) => p[0]),
    ys = beach.sand.map((p) => p[1]),
    groups: Group[] = [],
    swimmers: Swimmer[] = [],
    strolls: Stroll[] = [],
    { canvas, towels: tones, most } = rules;
  for (let i = Math.floor(Math.min(...xs) / GRID); i <= Math.max(...xs) / GRID; i += 1)
    for (let j = Math.floor(Math.min(...ys) / GRID); j <= Math.max(...ys) / GRID; j += 1) {
      const lot = (n: number): number => hash(i * 7.13 + n * 3.7, j * 5.31 + n * 1.9),
        x = (i + 0.25 + 0.5 * lot(0)) * GRID,
        y = (j + 0.25 + 0.5 * lot(1)) * GRID;
      if (!inside(beach.sand, x, y) || taken.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + 2.5)) continue;
      const wet = -toWater(beach.shore, x, y);
      if (wet < 5) continue;
      const step = 0.5,
        wx = toWater(beach.shore, x + step, y) - toWater(beach.shore, x - step, y),
        wy = toWater(beach.shore, x, y + step) - toWater(beach.shore, x, y - step),
        face = Math.atan2(wy, wx) + (lot(2) - 0.5) * 0.7,
        luck = Math.min(1, lot(3) * 0.75 + Math.min(1, wet / 60) * 0.6),
        many = lot(4) < 0.3 ? 1 : lot(4) < 0.8 ? 2 : 3,
        sun = lot(5) < 0.5;
      const spread = Array.from({ length: many }, (_, k): Towel => {
        const side = (k - (many - 1) / 2) * 1.35,
          back = 0.35 * (lot(k + 10) - 0.5),
          turn = face + (lot(k + 14) - 0.5) * 0.24,
          who = lot(k + 18);
        return {
          x: x - Math.sin(face) * side + Math.cos(face) * back,
          y: y + Math.cos(face) * side + Math.sin(face) * back,
          turn,
          tone: Math.floor(lot(k + 22) * tones.length),
          who: who < 0.42 ? "lies" : who < 0.74 ? "sits" : null,
          seed: Math.floor(lot(k + 26) * 4096),
        };
      });
      groups.push({
        x,
        y,
        face,
        luck,
        canvas: sun ? Math.floor(lot(6) * canvas.length) : null,
        high: 2.05 + 0.25 * lot(7),
        towels: spread,
      });
    }
  for (const line of beach.shore) {
    const long = lengthOf(line),
      many = Math.round(long / 6);
    for (let k = 0; k < many; k += 1) {
      const lot = (n: number): number => hash(line[0][0] + k * 3.31 + n * 7.7, line[0][1] + k * 1.27 + n * 2.3),
        at = along(line, ((k + lot(0)) / many) * long),
        off = WADE[0] + (WADE[1] - WADE[0]) * lot(1) ** 1.4,
        x = at.x - at.uy * off,
        y = at.y + at.ux * off,
        wet = toWater(beach.shore, x, y);
      if (wet > 1 && !inside(beach.sand, x, y))
        swimmers.push({
          x,
          y,
          face: lot(2) * 2 * Math.PI,
          deep: Math.min(1.25, wet * SLOPE),
          luck: 0.1 + 0.9 * lot(3),
          seed: Math.floor(lot(4) * 4096),
        });
    }
    if (long > 60)
      for (let k = 0; k < most.walkers; k += 1) {
        const lot = (n: number): number => hash(long + k * 5.1 + n, k * 2.7 + n * 3.3);
        strolls.push({
          line,
          long,
          from: lot(0) * 2 * long,
          pace: 0.8 + 0.4 * lot(1),
          luck: 0.05 + 0.14 * k,
          seed: Math.floor(lot(2) * 4096),
        });
      }
  }
  const first = <T extends { luck: number }>(all: T[], n: number): T[] =>
    all.sort((a, b) => a.luck - b.luck).slice(0, n);
  return {
    groups: first(groups, most.groups),
    swimmers: first(swimmers, most.swimmers),
    strolls: first(strolls, most.walkers),
  };
};
/** Someone who walks up and down at the edge of the water, on the wet sand. */
export const strolling = ({ line, long, from, pace }: Stroll, now: number): { x: number; y: number; face: number } => {
  const s = (from + pace * now) % (2 * long),
    back = s > long,
    at = along(line, back ? 2 * long - s : s),
    [ux, uy] = back ? [-at.ux, -at.uy] : [at.ux, at.uy];
  return { x: at.x + at.uy * 1.6, y: at.y - at.ux * 1.6, face: Math.atan2(uy, ux) };
};
/** Four players and a ball at one net: the ball goes to and fro, each flight takes `beat` seconds. Places are in metres along and across the net. */
export const rally = (
  seed: number,
  now: number,
  beat = 1.7,
): {
  ball: [across: number, along: number, high: number];
  players: { across: number; along: number }[];
  hits: number;
} => {
  const n = Math.floor(now / beat),
    u = now / beat - n,
    spot = (k: number): [number, number] => {
      const side = k % 2 ? 1 : -1;
      return [side * (2.6 + 3.2 * hash(k * 1.3 + seed, 2.1)), (hash(k * 2.9, seed + 0.7) - 0.5) * 5.4];
    },
    [ax, ay] = spot(n),
    [bx, by] = spot(n + 1);
  const players = [-1, 1].flatMap((side) =>
    [0, 1].map((one) => {
      const home: [number, number] = [side * (one ? 5.6 : 3), one ? 1.7 : -1.7],
        due = (k: number, [, along1]: [number, number]): boolean =>
          (k % 2 ? 1 : -1) === side && (along1 > 0 ? 1 : 0) === one,
        ease = (t: number): number => t * t * (3 - 2 * t);
      const from: [number, number] = due(n, [ax, ay]) ? [ax, ay] : home,
        to: [number, number] = due(n + 1, [bx, by]) ? [bx, by] : home,
        w = ease(u);
      return { across: from[0] + (to[0] - from[0]) * w, along: from[1] + (to[1] - from[1]) * w };
    }),
  );
  return { ball: [ax + (bx - ax) * u, ay + (by - ay) * u, 1.9 + 4 * 2.3 * u * (1 - u)], players, hits: n % 2 ? 1 : -1 };
};
