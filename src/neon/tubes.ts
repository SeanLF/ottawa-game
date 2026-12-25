import type { Sign } from "../signs.ts";
import { chance } from "./rules.ts";

export interface Density { panel: number; blade: number; crown: number; corner: number }
/** One flat piece of light: a corner, its two sides, which hue, and what it is. */
export interface Tube { at: Spot; wide: Spot; tall: Spot; hue: number; kind: "line" | "panel" | "blade"; says: number; own: number }
export interface Lamp { x: number; y: number; z: number; hue: number; much: number }
type Spot = [x: number, y: number, z: number];
const HIGH = 18, TOWER = 20, FOOT = 5;
/** What shines on the walls of a block. A wall is ax, ay, bx, by, from, to, base and which house, as the block keeps it. */
export const tubesOf = (walls: ArrayLike<number>, may: (x: number, y: number) => boolean, much: Density, words: number, free: (house: number) => boolean = () => true): Tube[] => {
  const out: Tube[] = [];
  for (let k = 0; k + 7 < walls.length; k += 8) {
    const ax = walls[k], ay = walls[k + 1], bx = walls[k + 2], by = walls[k + 3], from = walls[k + 4], to = walls[k + 5], base = walls[k + 6], house = walls[k + 7], long = Math.hypot(bx - ax, by - ay);
    if (long < 0.6 || !free(house) || !may((ax + bx) / 2, (ay + by) / 2)) continue;
    const ux = (bx - ax) / long, uy = (by - ay) / long, nx = uy, ny = -ux, on = (s: number, z: number, off: number): Spot => [ax + ux * s + nx * off, ay + uy * s + ny * off, base + z], own = chance(ax + by, ay - bx), mine = chance(house * 7.1 + base, to), hue = Math.floor(mine * 6);
    if (to > TOWER && mine < much.crown) {
      out.push({ at: on(-0.1, to - 0.42, 0.14), wide: [ux * (long + 0.2), uy * (long + 0.2), 0], tall: [0, 0, 0.3], hue, kind: "line", says: 0, own });
      if (own < much.corner && long > 4) out.push({ at: on(0.12, FOOT, 0.14), wide: [ux * 0.2, uy * 0.2, 0], tall: [0, 0, to - FOOT - 0.4], hue, kind: "line", says: 0, own });
    }
    if (from > 0.5 || long < 7) continue;
    if (to > HIGH && own < much.panel) {
      const wide = Math.min(long * 0.62, 7 + 8 * chance(own, 1)), tall = Math.min(to - 11, wide * (0.55 + 0.9 * chance(own, 2))), z = 8 + (to - 11 - tall) * chance(own, 3) * 0.7;
      if (tall > 3) out.push({ at: on((long - wide) * (0.2 + 0.6 * chance(own, 4)), z, 0.4), wide: [ux * wide, uy * wide, 0], tall: [0, 0, tall], hue: Math.floor(chance(own, 5) * 6), kind: "panel", says: Math.floor(chance(own, 6) * words), own });
    } else if (to > 9 && own < much.panel + much.blade) {
      const tall = Math.min(to - 5.4, 4 + 7 * chance(own, 7)), s = long * (0.15 + 0.7 * chance(own, 8)), hues = Math.floor(chance(own, 9) * 6), says = Math.floor(chance(own, 10) * words);
      out.push({ at: on(s, 4.6, 0.25), wide: [nx * 1.25, ny * 1.25, 0], tall: [0, 0, tall], hue: hues, kind: "blade", says, own });
    }
  }
  return out;
};
/** The light that falls out of the ground floors along a street: a weak lamp every twelve metres of wall. */
export const frontsOf = (walls: ArrayLike<number>, may: (x: number, y: number) => boolean): Lamp[] => {
  const out: Lamp[] = [];
  for (let k = 0; k + 7 < walls.length; k += 8) {
    const ax = walls[k], ay = walls[k + 1], ux = walls[k + 2] - ax, uy = walls[k + 3] - ay, long = Math.hypot(ux, uy), many = Math.floor(long / 12 + 0.5);
    if (walls[k + 4] > 0.5 || walls[k + 5] < 5) continue;
    for (let n = 0; n < many; n += 1) {
      const t = (n + 0.5) / many, x = ax + ux * t + uy / long * 2, y = ay + uy * t - ux / long * 2, own = chance(x, y);
      if (own < 0.75 && may(x, y)) out.push({ x, y, z: walls[k + 6] + 3.5, hue: own < 0.3 ? 2 : Math.floor(chance(own, 3) * 6), much: 0.3 + 0.5 * own });
    }
  }
  return out;
};
/** Where the light of the street comes from: every name of a shop, every blade and every panel. */
export const lampsOf = (tubes: readonly Tube[], signs: readonly Sign[], may: (x: number, y: number) => boolean, toneOf: (name: string) => number): Lamp[] => [
  ...signs.filter(([ax, ay, bx, by]) => may((ax + bx) / 2, (ay + by) / 2)).map(([ax, ay, bx, by, base, , name]): Lamp => { const l = Math.hypot(bx - ax, by - ay) || 1; return { x: (ax + bx) / 2 + (by - ay) / l * 1.6, y: (ay + by) / 2 - (bx - ax) / l * 1.6, z: base + 4, hue: toneOf(name) % 6, much: 1 }; }),
  ...tubes.filter((t) => t.kind !== "line").map(({ at, wide, tall, hue, kind }): Lamp => { const l = Math.hypot(wide[0], wide[1]), out = kind === "panel" ? 3 : 0; return { x: at[0] + wide[0] / 2 + wide[1] / l * out, y: at[1] + wide[1] / 2 - wide[0] / l * out, z: at[2] + Math.min(tall[2] / 2, 5), hue, much: kind === "panel" ? 1.7 : 1 }; }),
];
