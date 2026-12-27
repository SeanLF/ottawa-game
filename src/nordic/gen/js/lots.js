/**
 * @typedef {object} Lots
 * @property {number} n
 * @property {Float32Array} x
 * @property {Float32Array} z
 * @property {Float32Array} l
 * @property {Float32Array} d
 * @property {Float32Array} sin
 * @property {Float32Array} cos
 * @property {Uint8Array} floors
 * @property {Uint8Array} fabric
 * @property {Uint8Array} use
 * @property {Uint8Array} front
 * @property {Uint8Array} seed
 * @property {Uint16Array} block
 * @property {Uint8Array} [trade]
 * @property {number[][]} cells
 * @property {number[]} origin
 */

/**
 * @param {number} i
 * @param {number} salt
 */
export function chance(i, salt) {
  let t = Math.imul(i ^ (salt * 0x9e3779b1), 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
/**
 * @template {string} K
 * @param {Partial<Record<K, number>>} weights
 * @param {number} u
 * @returns {K}
 */
export function choose(weights, u) {
  const all = /** @type {[K, number][]} */ (Object.entries(weights));
  let left = u * all.reduce((sum, [, w]) => sum + w, 0);
  for (const [name, w] of all) {
    left -= w;
    if (left < 0) return name;
  }
  return all[all.length - 1][0];
}
