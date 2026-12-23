import { pastRavine } from './locks.js';
import { eachVertex } from './valley.js';

/** @typedef {import('./valley.js').Valley} Valley */

const STRETCH = [-1100, -760, 300, 420];
const FOOT = -22;
export const RIM = -1.4;
const BEDS = [1.2, 0.5, 2.4, 0.6, 1.5, 0.45, 3.2, 0.7, 1.3, 0.5, 2.8, 0.6, 1.9, 0.5];
const BLEND = 12;
const BENCH = { level: -22.1, from: 0.5, to: 9.5, rise: 0.35, end: 13 };
const STEEPER = [
  [-22.2, -22.2],
  [-19.5, -20.6],
  [-13, -15.4],
  [-5, -3],
  [-2.5, -0.7],
  [0, 0],
];

/** @type {{ low: number, top: number }[]} */
export const BEDDING = [];
for (let low = FOOT, k = 0; low < RIM - 0.6; k++) {
  const top = Math.min(RIM + 0.3, low + BEDS[k % BEDS.length]);
  BEDDING.push({ low, top });
  low = top;
}

/** @param {number} h */
export const bedAt = (h) =>
  BEDDING.reduce((best, { top }) => (Math.abs(top - h) < Math.abs(best - h) ? top : best), BEDDING[0].top);

/**
 * @param {number} h
 * @returns {number}
 */
export function steeper(h) {
  for (let k = 1; k < STEEPER.length; k++) {
    const [a, b] = [STEEPER[k - 1], STEEPER[k]];
    if (h <= b[0] && h >= a[0]) return a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0]);
  }
  return h;
}

/**
 * @param {number} x
 * @param {number} z
 */
export const nearParliament = (x, z) => x > STRETCH[0] && z > STRETCH[1] && x < STRETCH[2] && z < STRETCH[3];

/**
 * @param {Valley} valley
 * @param {Pick<import('./waterline.js').Shores, 'shore'>} shores
 * @returns {Valley['heights']}
 */
export function steepen(valley, { shore }) {
  const out = valley.heights.slice();
  const cliff = valley.names.indexOf('cliff');
  eachVertex(
    valley,
    (x, z, at) => {
      if (valley.kinds[at] !== cliff) return;
      const share = Math.max(0, Math.min(1, pastRavine(x, z) / BLEND));
      out[at] += (steeper(out[at]) - out[at]) * share;
      const d = shore[at];
      if (d > BENCH.from && d < BENCH.end)
        out[at] = Math.min(out[at], BENCH.level + Math.max(0, d - BENCH.to) * BENCH.rise);
    },
    STRETCH,
  );
  return out;
}
