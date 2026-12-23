import { APPROACH, alongLocks, LOCKS } from './locks.js';
import { chance } from './lots.js';

/** @typedef {import('./valley.js').Valley} Valley */

const STRETCH = [-1100, -760, 300, 420];
const BESIDE_LOCKS = 24;
const FOOT = -22;
const RIM = -1.4;
const LEAN = 0.22;
const BEDS = [1.2, 0.5, 2.4, 0.6, 1.5, 0.45, 3.2, 0.7, 1.3, 0.5, 2.8, 0.6, 1.9, 0.5];
const STEEPER = [
  [-22.2, -22.2],
  [-19.5, -20.6],
  [-13, -15.4],
  [-5, -3],
  [-2.5, -0.7],
  [0, 0],
];

/** @typedef {{ low: number, top: number, edge: number }} Bed */

/** @type {Bed[]} */
export const LEDGES = [];
for (let low = FOOT, k = 0; low < RIM - 0.6; k++) {
  const top = Math.min(RIM + 0.3, low + BEDS[k % BEDS.length]);
  LEDGES.push({ low, top, edge: low + (top - low) * LEAN });
  low = top;
}

/**
 * @param {number} x
 * @param {number} z
 * @param {number} salt
 */
function blocks(x, z, salt) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f));
  /**
   * @param {number} a
   * @param {number} b
   */
  const at = (a, b) => chance((i + a) * 7919 + (j + b) * 104729, salt);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v - 0.5;
}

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
 * @param {number} h
 */
export function broken(x, z, h) {
  const { t, a } = alongLocks(x, z);
  const clear = t > LOCKS.basin && t < APPROACH ? Math.max(0, Math.min(1, (Math.abs(a) - 28) / 9)) : 1;
  const inside = clear * Math.max(0, Math.min(1, (h - FOOT) / 2)) * Math.max(0, Math.min(1, (RIM + 1 - h) / 2));
  return h + inside * (blocks(x / 9, z / 9, 3) * 3.4 + blocks(x / 3.4, z / 3.4, 8) * 1.9);
}

/**
 * @param {number} h
 * @returns {number}
 */
export function ledgeOver(h) {
  if (h < LEDGES[0].edge || h > RIM + 0.3) return h;
  return LEDGES.findLast(({ edge }) => edge <= h)?.top ?? h;
}

/**
 * @param {number} x
 * @param {number} z
 */
export function onStretch(x, z) {
  if (x < STRETCH[0] || z < STRETCH[1] || x > STRETCH[2] || z > STRETCH[3]) return false;
  const { t, a } = alongLocks(x, z);
  return Math.abs(a) > BESIDE_LOCKS || t > APPROACH || t < LOCKS.basin;
}

/**
 * @param {Valley} valley
 * @returns {Valley['heights']}
 */
export function steepen({ origin, step, side, tiles, heights, kinds, names }) {
  const out = heights.slice();
  const row = side + 1;
  const cliff = names.indexOf('cliff');
  for (let at = 0; at < out.length; at++) {
    if (kinds[at] !== cliff) continue;
    const t = Math.floor(at / (row * row));
    const x = origin[0] + (tiles[t * 2] * side + (at % row)) * step;
    const z = origin[1] + (tiles[t * 2 + 1] * side + (Math.floor(at / row) % row)) * step;
    if (onStretch(x, z)) out[at] = steeper(out[at]);
  }
  return out;
}

/**
 * @param {Valley} valley
 * @param {number} x
 * @param {number} z
 */
export function ledgeAt(valley, x, z) {
  const h = valley.heightAt(x, z);
  return h < LEDGES[0].edge || h > RIM || !onStretch(x, z) || valley.kindAt(x, z) !== 'cliff'
    ? h
    : ledgeOver(broken(x, z, h));
}
