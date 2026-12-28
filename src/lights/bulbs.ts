import { chance } from "../core/chance.ts";
const EVERY_TURN = 2.39996,
  chanceAt = (n: number): number => chance(n, 0, 0, 4.1);
export const bulbsOn = (tall: number, round: number, usual: number): number =>
  Math.round(usual * Math.min(5, Math.max(0.5, (tall * round) / 22)));
export const hung = (
  trees: readonly (readonly number[])[],
  usual: number,
  dyes: readonly (readonly number[])[],
): { at: number[]; dye: number[] } => {
  const at: number[] = [],
    dye: number[] = [];
  trees.forEach(([x, y, z, tall, r], n) => {
    const own = dyes[Math.floor(chanceAt(n) * dyes.length)],
      many = bulbsOn(tall, r, usual);
    for (let k = 0; k < many; k += 1) {
      const u = (k + chanceAt(n * 3 + k)) / many,
        round = k * EVERY_TURN + chanceAt(n) * 6,
        far = r * (1.02 - u) ** 0.7 * (0.72 + 0.34 * chanceAt(n * 7 + k * 1.3)),
        low = tall * 0.22;
      at.push(x + Math.cos(round) * far, z + low + (tall - low) * u, -(y + Math.sin(round) * far));
      dye.push(...own, chanceAt(k + n * 0.7));
    }
  });
  return { at, dye };
};
