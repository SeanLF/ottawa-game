import { gunzip } from './bytes.js';

/**
 * @typedef {object} ValleyFile
 * @property {number[]} origin
 * @property {number} step
 * @property {number} side
 * @property {string} tiles
 * @property {string} heights
 * @property {string} kinds
 * @property {string[]} names
 */
/**
 * @typedef {object} Valley
 * @property {number[]} origin
 * @property {number} step
 * @property {number} side
 * @property {string[]} names
 * @property {Uint16Array} tiles
 * @property {Float32Array} heights
 * @property {Uint8Array} kinds
 * @property {(column: number, row: number) => number} tileAt
 * @property {(x: number, z: number) => number} heightAt
 * @property {(x: number, z: number) => string} kindAt
 */

/**
 * @param {Pick<Valley, 'origin' | 'step' | 'side' | 'names' | 'tiles' | 'heights' | 'kinds'>} field
 * @returns {Valley}
 */
export function valleyOf(field) {
  const { origin, step, side, names, tiles, heights, kinds } = field;
  const [x0, z0] = origin;
  const row = side + 1;
  const each = row * row;
  let wide = 0;
  let deep = 0;
  for (let i = 0; i < tiles.length; i += 2) {
    wide = Math.max(wide, tiles[i] + 1);
    deep = Math.max(deep, tiles[i + 1] + 1);
  }
  const places = new Int32Array(wide * deep).fill(-1);
  for (let i = 0; i < tiles.length; i += 2) places[tiles[i + 1] * wide + tiles[i]] = i / 2;

  /**
   * @param {number} column
   * @param {number} line
   */
  const tileAt = (column, line) =>
    column < 0 || line < 0 || column >= wide || line >= deep ? -1 : places[line * wide + column];

  return {
    ...field,
    tileAt,
    heightAt(x, z) {
      const u = (x - x0) / step;
      const v = (z - z0) / step;
      const column = Math.floor(u / side);
      const line = Math.floor(v / side);
      const tile = tileAt(column, line);
      if (tile < 0) return 0;
      const a = u - column * side;
      const b = v - line * side;
      const i = Math.min(side - 1, Math.floor(a));
      const j = Math.min(side - 1, Math.floor(b));
      const o = tile * each + j * row + i;
      const low = heights[o] + (heights[o + 1] - heights[o]) * (a - i);
      const high = heights[o + row] + (heights[o + row + 1] - heights[o + row]) * (a - i);
      return low + (high - low) * (b - j);
    },
    kindAt(x, z) {
      const a = Math.round((x - x0) / step);
      const b = Math.round((z - z0) / step);
      const column = Math.floor(a / side);
      const line = Math.floor(b / side);
      const tile = tileAt(column, line);
      return names[tile < 0 ? 0 : kinds[tile * each + (b - line * side) * row + a - column * side]];
    },
  };
}

/**
 * @param {Pick<Valley, 'origin' | 'step' | 'side' | 'tiles' | 'tileAt'>} valley
 * @param {(x: number, z: number, at: number) => void} visit
 * @param {number[]} [box]
 */
export function eachVertex({ origin, step, side, tiles, tileAt }, visit, box) {
  const row = side + 1;
  const wide = side * step;
  /** @param {number} t */
  const eachIn = (t) => {
    const x0 = origin[0] + tiles[t * 2] * wide;
    const z0 = origin[1] + tiles[t * 2 + 1] * wide;
    const [x1, z1, x2, z2] = box ?? [x0, z0, x0 + wide, z0 + wide];
    const from = [Math.max(0, Math.ceil((x1 - x0) / step)), Math.max(0, Math.ceil((z1 - z0) / step))];
    const to = [Math.min(side, Math.floor((x2 - x0) / step)), Math.min(side, Math.floor((z2 - z0) / step))];
    for (let j = from[1]; j <= to[1]; j++)
      for (let i = from[0]; i <= to[0]; i++) visit(x0 + i * step, z0 + j * step, (t * row + j) * row + i);
  };
  if (!box) {
    for (let t = 0; t < tiles.length / 2; t++) eachIn(t);
    return;
  }
  const [left, top, right, bottom] = box.map((v, k) => Math.floor((v - origin[k % 2] - (k < 2 ? 0.001 : 0)) / wide));
  for (let line = top; line <= bottom; line++)
    for (let column = left; column <= right; column++) {
      const t = tileAt(column, line);
      if (t >= 0) eachIn(t);
    }
}

const ROUND = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];
const FLAT = -0.02;
const RINGS = 4;
const BEYOND = 255;
export const STREET = 0.1;

/**
 * @param {Valley} valley
 * @param {Valley['heights']} natural
 * @returns {Valley & { ring: Uint8Array }}
 */
export function openRim(valley, natural) {
  const { side, tiles, heights, tileAt } = valley;
  const row = side + 1;
  const out = heights.slice();
  /**
   * @param {number} i
   * @param {number} j
   */
  const at = (i, j) => {
    const [column, line] = [Math.floor(i / side), Math.floor(j / side)];
    const tile = tileAt(column, line);
    return tile < 0 ? -1 : (tile * row + j - line * side) * row + i - column * side;
  };
  const ring = Uint8Array.from(heights, (h) => (h < FLAT ? 0 : BEYOND));
  for (let round = 1; round <= RINGS; round++) {
    /** @type {number[][]} */
    const found = [];
    for (let k = 0; k < out.length; k++) {
      if (ring[k] < BEYOND) continue;
      const t = Math.floor(k / (row * row));
      const i = tiles[t * 2] * side + (k % row);
      const j = tiles[t * 2 + 1] * side + (Math.floor(k / row) % row);
      let best = Number.POSITIVE_INFINITY;
      for (const [u, v] of ROUND) {
        const [a, b] = [at(i + u, j + v), at(i + 2 * u, j + 2 * v)];
        if (a < 0 || b < 0 || ring[a] === BEYOND || ring[b] === BEYOND) continue;
        const rise = round > 1 ? 2 * out[a] - out[b] : ((2 * natural[a] - natural[b]) * heights[a]) / natural[a];
        best = Math.min(best, rise);
      }
      if (best < 1e9) found.push([k, Math.max(0.2, Math.min(24, best))]);
    }
    for (const [k, h] of found) {
      out[k] = h;
      ring[k] = round;
    }
  }
  return { ...valleyOf({ ...valley, heights: out }), ring };
}

const OVER = -2.5;

/**
 * @param {Pick<Valley, 'heightAt' | 'step'>} valley
 * @param {number[][]} rings
 */
export const hangs = ({ heightAt, step }, rings) =>
  rings.some((ring) => {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [dx, dz] = [ring[i] - ring[j], ring[i + 1] - ring[j + 1]];
      const n = Math.ceil(Math.hypot(dx, dz) / step);
      for (let k = 0; k < n; k++) if (heightAt(ring[j] + (dx * k) / n, ring[j + 1] + (dz * k) / n) < OVER) return true;
    }
    return false;
  });

/** @param {ValleyFile} file */
export async function decodeValley(file) {
  const [tiles, planes, kinds] = await Promise.all([file.tiles, file.heights, file.kinds].map(gunzip));
  const bytes = new Uint8Array(planes);
  const count = bytes.length / 2;
  const heights = new Float32Array(count);
  let sum = 0;
  for (let i = 0; i < count; i++) {
    sum = ((sum + bytes[i] + (bytes[i + count] << 8)) << 16) >> 16;
    heights[i] = sum / 100;
  }
  const { origin, step, side, names } = file;
  return valleyOf({
    ...{ origin, step, side, names, heights },
    ...{ tiles: new Uint16Array(tiles), kinds: new Uint8Array(kinds) },
  });
}
