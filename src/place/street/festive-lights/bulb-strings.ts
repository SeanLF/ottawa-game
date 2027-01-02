import { chance } from "../../../base/core/hash-noise.ts";

const EVERY_TURN = 2.39996,
  chanceAt = (n: number): number => chance(n, 0, 0, 4.1);
export const bulbsOn = (tall: number, round: number, usual: number): number =>
  Math.round(usual * Math.min(5, Math.max(0.5, (tall * round) / 22)));
const CLOSE = 0.5;
interface Trunk {
  x: number;
  y: number;
  z?: number;
  skirt?: number;
}
export interface Standing {
  posts: (x: number, y: number, room: number) => readonly Trunk[];
  settled: (x: number, y: number) => boolean;
}
export const grown = (trees: readonly (readonly number[])[], { posts, settled }: Standing): number[][] =>
  trees.flatMap(([x, y, z, tall, r], n) => {
    if (!settled(x, y)) return [[x, y, z, tall, r, n]];
    const trunk = posts(x, y, CLOSE).find(({ skirt }) => skirt !== undefined);
    return trunk ? [[trunk.x, trunk.y, trunk.z ?? z, tall, r, n]] : [];
  });
export const hung = (
  trees: readonly (readonly number[])[],
  usual: number,
  dyes: readonly (readonly number[])[],
): { at: number[]; dye: number[] } => {
  const at: number[] = [],
    dye: number[] = [];
  trees.forEach(([x, y, z, tall, r, own = -1], k) => {
    const n = own < 0 ? k : own;
    const dyed = dyes[Math.floor(chanceAt(n) * dyes.length)],
      many = bulbsOn(tall, r, usual);
    for (let k = 0; k < many; k += 1) {
      const u = (k + chanceAt(n * 3 + k)) / many,
        round = k * EVERY_TURN + chanceAt(n) * 6,
        far = r * (1.02 - u) ** 0.7 * (0.72 + 0.34 * chanceAt(n * 7 + k * 1.3)),
        low = tall * 0.22;
      at.push(x + Math.cos(round) * far, z + low + (tall - low) * u, -(y + Math.sin(round) * far));
      dye.push(...dyed, chanceAt(k + n * 0.7));
    }
  });
  return { at, dye };
};
