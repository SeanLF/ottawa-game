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
