import { nearParliament } from './cliffs.js';
import { chance } from './lots.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {import('./waterline.js').Shores} Shores */

const WILD = 2;
const PINE = 0.42;

/** @type {Record<string, { share: number, size: [number, number] }>} */
const GROWS = {
  forest: { share: 0.17, size: [0.75, 1.25] },
  cliff: { share: 0.1, size: [0.24, 0.6] },
  meadow: { share: 0.012, size: [0.8, 1.2] },
};
const CEDARS = { share: 0.34, size: [0.28, 0.78] };

/**
 * @param {Valley} valley
 * @param {Shores} shores
 */
export function plantBanks(valley, { level, shore }) {
  const { origin, step, side, tiles, heights, kinds, names } = valley;
  const row = side + 1;
  const out = [];
  for (let at = 0; at < heights.length; at++) {
    const usual = GROWS[names[kinds[at]]];
    const h = heights[at];
    if (!usual || h > -0.6 || shore[at] < 3 || chance(at, 1) > CEDARS.share) continue;
    if (!Number.isNaN(level[at]) && h < level[at] + 0.7) continue;
    const t = Math.floor(at / (row * row));
    const i = at % row;
    const j = Math.floor(at / row) - t * row;
    if (i === side || j === side) continue;
    const x = origin[0] + (tiles[t * 2] * side + i + chance(at, 2) - 0.5) * step;
    const z = origin[1] + (tiles[t * 2 + 1] * side + j + chance(at, 3) - 0.5) * step;
    const steep = names[kinds[at]] === 'cliff';
    const grows = steep && nearParliament(x, z) ? CEDARS : usual;
    if (chance(at, 1) > grows.share || (grows === CEDARS && shore[at] < 11)) continue;
    const [small, large] = grows.size;
    const pine = steep ? chance(at, 5) * 0.6 : chance(at, 5);
    out.push(
      x,
      z,
      small + (large - small) * chance(at, 4) ** (steep ? 2 : 1),
      WILD + Math.min(0.99, pine < PINE ? pine : pine * 0.99),
    );
  }
  return out;
}
