import type { Sign } from "../buildings/signs.ts";
import { across, CLEAR, type Large, largeOn } from "./large.ts";
import { chance } from "./rules.ts";

export interface Density {
  panel: number;
  blade: number;
  crown: number;
  corner: number;
}
/** One flat piece of light: a corner, its two sides, which hue, and what it is. */
export interface Tube {
  at: Spot;
  wide: Spot;
  tall: Spot;
  hue: number;
  kind: "line" | "panel" | "blade" | "tall" | "screen";
  says: number;
  own: number /** The symbol of the shop. */;
  mark?: number;
}
export interface Lamp {
  x: number;
  y: number;
  z: number;
  hue: number;
  much: number;
}
export type Spot = [x: number, y: number, z: number];
/** How many colours signs have; the plain warm lamp comes after them. */
export const HUES = 10,
  WARM = HUES;
const HIGH = 14,
  SLOT = 24,
  CLOSE = 10,
  NARROW = 4.5,
  TOWER = 20,
  FOOT = 5;
/** What shines on the walls of a block. A wall is ax, ay, bx, by, from, to, base and which house, as the block keeps it. */
export const tubesOf = (
  walls: ArrayLike<number>,
  may: (x: number, y: number) => boolean,
  much: Density,
  words: number,
  free: (house: number) => boolean = () => true,
  large: Large | null = null,
): Tube[] => {
  const out: Tube[] = [];
  for (let k = 0; k + 7 < walls.length; k += 8) {
    const ax = walls[k],
      ay = walls[k + 1],
      bx = walls[k + 2],
      by = walls[k + 3],
      from = walls[k + 4],
      to = walls[k + 5],
      base = walls[k + 6],
      house = walls[k + 7],
      long = Math.hypot(bx - ax, by - ay);
    if (long < 0.6 || !free(house) || !may((ax + bx) / 2, (ay + by) / 2)) continue;
    const ux = (bx - ax) / long,
      uy = (by - ay) / long,
      nx = uy,
      ny = -ux,
      on = (s: number, z: number, off: number): Spot => [ax + ux * s + nx * off, ay + uy * s + ny * off, base + z],
      own = chance(ax + by, ay - bx),
      mine = chance(house * 7.1 + base, to),
      hue = Math.floor(mine * HUES);
    if (to > TOWER && mine < much.crown) {
      out.push({
        at: on(-0.1, to - 0.42, 0.14),
        wide: [ux * (long + 0.2), uy * (long + 0.2), 0],
        tall: [0, 0, 0.3],
        hue,
        kind: "line",
        says: 0,
        own,
      });
      if (own < much.corner && long > 4)
        out.push({
          at: on(0.12, FOOT, 0.14),
          wide: [ux * 0.2, uy * 0.2, 0],
          tall: [0, 0, to - FOOT - 0.4],
          hue,
          kind: "line",
          says: 0,
          own,
        });
    }
    const busy =
      large !== null && to > 8 && from <= 0.5 && long > NARROW && large.busy((ax + bx) / 2, (ay + by) / 2, nx, ny);
    if (from > 0.5 || (long < 7 && !busy)) continue;
    const slots = Math.max(1, Math.round(long / (busy ? CLOSE : SLOT))),
      room = long / slots;
    for (let n = 0; n < slots; n += 1) {
      const lot = chance(own, n + 11),
        left = n * room;
      if (large && to > 8 && chance(lot, 21) < (busy ? large.dense : large.thin)) {
        const [x, y] = on(left + room / 2, 0, 0.3),
          big =
            may(x, y) && !across(walls, x, y, nx, ny, CLEAR)
              ? largeOn(on, [ux, uy], [nx, ny], to, left, room, lot, large.shops, HUES)
              : null;
        if (big) {
          out.push(big);
          continue;
        }
      }
      /** On the busy streets the large ones stand alone: small ones between them would only be noise. */
      if (busy) continue;
      if (to > HIGH && lot < much.panel) {
        const wide = Math.min(room * 0.8, 11 + 12 * chance(lot, 1)),
          tall = Math.min(to - 9, wide * (0.55 + 0.9 * chance(lot, 2))),
          z = 7 + (to - 8 - tall) * chance(lot, 3) * 0.7;
        if (tall > 3)
          out.push({
            at: on(left + (room - wide) * (0.2 + 0.6 * chance(lot, 4)), z, 0.4),
            wide: [ux * wide, uy * wide, 0],
            tall: [0, 0, tall],
            hue: Math.floor(chance(lot, 5) * HUES),
            kind: "panel",
            says: Math.floor(chance(lot, 6) * words),
            own: lot,
          });
      } else if (to > 9 && lot < much.panel + much.blade) {
        const tall = Math.min(to - 5.4, 4 + 7 * chance(lot, 7)),
          s = left + room * (0.15 + 0.7 * chance(lot, 8));
        out.push({
          at: on(s, 4.6, 0.25),
          wide: [nx * 1.25, ny * 1.25, 0],
          tall: [0, 0, tall],
          hue: Math.floor(chance(lot, 9) * HUES),
          kind: "blade",
          says: Math.floor(chance(lot, 10) * words),
          own: lot,
        });
      }
    }
  }
  return out;
};
/** The light along the foot of the walls: warm out of the ground floors, and coloured up the walls of a landmark. */
export const frontsOf = (
  walls: ArrayLike<number>,
  may: (x: number, y: number) => boolean,
  landmark: (house: number) => boolean = () => false,
): Lamp[] => {
  const out: Lamp[] = [];
  for (let k = 0; k + 7 < walls.length; k += 8) {
    const ax = walls[k],
      ay = walls[k + 1],
      ux = walls[k + 2] - ax,
      uy = walls[k + 3] - ay,
      long = Math.hypot(ux, uy),
      many = Math.floor(long / 14 + chance(ax, ay)),
      lit = landmark(walls[k + 7]);
    if (walls[k + 4] > 0.5 || walls[k + 5] < 5) continue;
    for (let n = 0; n < many; n += 1) {
      const t = (n + 0.5) / many,
        x = ax + ux * t + (uy / long) * 2,
        y = ay + uy * t - (ux / long) * 2,
        own = chance(x, y);
      if (own < 0.7 && may(x, y))
        out.push({
          x,
          y,
          z: walls[k + 6] + (lit ? 5 : 2.5),
          hue: lit ? (chance(walls[k + 7], 3) < 0.35 ? 6 : 2) : WARM,
          much: lit ? 1.1 : 0.35 + 0.4 * own,
        });
    }
  }
  return out;
};
/** The street lamps of a block, out of the places of the pools under them. */
export const postsOf = (pools: ArrayLike<number>, may: (x: number, y: number) => boolean): Lamp[] =>
  Array.from(
    { length: Math.floor(pools.length / 16) },
    (_, k): Lamp => ({
      x: pools[k * 16 + 12],
      y: -pools[k * 16 + 14],
      z: pools[k * 16 + 13] + 4.5,
      hue: WARM,
      much: 0.8,
    }),
  ).filter(({ x, y }) => may(x, y));
/** Where the light of the street comes from: every name of a shop, every blade and every panel. */
export const lampsOf = (
  tubes: readonly Tube[],
  signs: readonly Sign[],
  may: (x: number, y: number) => boolean,
  toneOf: (name: string) => number,
): Lamp[] => [
  ...signs
    .filter(([ax, ay, bx, by]) => may((ax + bx) / 2, (ay + by) / 2))
    .map(([ax, ay, bx, by, base, , name]): Lamp => {
      const l = Math.hypot(bx - ax, by - ay) || 1;
      return {
        x: (ax + bx) / 2 + ((by - ay) / l) * 1.6,
        y: (ay + by) / 2 - ((bx - ax) / l) * 1.6,
        z: base + 4,
        hue: toneOf(name) % HUES,
        much: 1,
      };
    }),
  ...tubes
    .filter((t) => t.kind !== "line")
    .map(({ at, wide, tall, hue, kind }): Lamp => {
      const l = Math.hypot(wide[0], wide[1]),
        flat = kind === "panel" || kind === "screen",
        out = flat ? 3 : 0;
      return {
        x: at[0] + wide[0] / 2 + (wide[1] / l) * out,
        y: at[1] + wide[1] / 2 - (wide[0] / l) * out,
        z: at[2] + Math.min(tall[2] / 2, 5),
        hue,
        much: flat ? 1.7 : kind === "tall" ? 1.3 : 1,
      };
    }),
];
