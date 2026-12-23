import { FLAT } from './footing.js';

const EVERY = 8;
const ENTRIES = 8;
const { ceil, hypot, max } = Math;

/**
 * @typedef {object} Lane
 * @property {string} id
 * @property {number} ax
 * @property {number} az
 * @property {number} ux
 * @property {number} uz
 * @property {number} long
 * @property {number} v
 * @property {number} phase
 * @property {number} tint
 * @property {number} y
 * @property {boolean} bike
 * @property {number} seed
 * @property {number} luck
 */

/**
 * @param {number[]} a
 * @param {boolean} bike
 * @param {string} id
 * @param {number} seed
 * @returns {Lane}
 */
export function makeLane([ax, az, bx, bz, v, phase, tint, y], bike, id, seed) {
  const long = max(0.01, hypot(bx - ax, bz - az));
  const luck = (((seed * 3.7) % 1) + 1) % 1;
  return {
    ...{ id, ax, az, ux: (bx - ax) / long, uz: (bz - az) / long, long },
    ...{ v, phase, tint, y, bike, seed, luck },
  };
}

/**
 * @param {Lane} lane
 * @param {number} t
 */
export function ghost({ ax, az, ux, uz, long, v, phase }, t) {
  const run = (((t * v) / (long * 2) + phase) % 1) * 2 * long;
  const s = run < long ? run : 2 * long - run;
  return { x: ax + ux * s, z: az + uz * s, way: /** @type {1 | -1} */ (run < long ? 1 : -1) };
}

/**
 * @param {Lane} lane
 * @param {{ x: number, z: number }} p
 */
export const along = ({ ax, az, ux, uz }, { x, z }) => (x - ax) * ux + (z - az) * uz;
/**
 * @param {Lane} lane
 * @param {{ x: number, z: number }} p
 */
export const beside = ({ ax, az, ux, uz }, { x, z }) => (z - az) * ux - (x - ax) * uz;

/**
 * @param {(x: number, z: number) => number} heightAt
 * @param {number} ax
 * @param {number} az
 * @param {number} bx
 * @param {number} bz
 */
export function level(heightAt, ax, az, bx, bz) {
  const n = ceil(hypot(bx - ax, bz - az) / EVERY) || 1;
  for (let k = 0; k <= n; k++) if (heightAt(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n) < FLAT) return false;
  return true;
}

/**
 * @param {(x: number, z: number) => number} heightAt
 * @param {number[]} lanes
 * @param {number} from
 */
export function onLevel(heightAt, lanes, from) {
  let to = from;
  for (let i = from; i < lanes.length; i += ENTRIES) {
    if (!level(heightAt, lanes[i], lanes[i + 1], lanes[i + 2], lanes[i + 3])) continue;
    lanes.copyWithin(to, i, i + ENTRIES);
    to += ENTRIES;
  }
  lanes.length = to;
}
