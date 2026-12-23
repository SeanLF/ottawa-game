import { inPolygons } from './geom.js';

/** @typedef {import('./river.js').River} River */

const CELL = 20;
const REACH = [-2160, -1900, 720, 960];
const LEVEL = -24;
const FROM_FALLS = 26;
const ROUNDS = 420;
const OVER = 1.93;
const PARLIAMENT = [-420, -420];

/**
 * @param {River} river
 */
export function currentOf({ sheets, falls }) {
  const [wide, deep] = [0, 1].map((k) => Math.round((REACH[k + 2] - REACH[k]) / CELL));
  const count = wide * deep;
  /**
   * @param {number} i
   * @param {number} j
   */
  const middle = (i, j) => [REACH[0] + (i + 0.5) * CELL, REACH[1] + (j + 0.5) * CELL];
  const lower = sheets.filter(({ level }) => level === LEVEL);
  const wet = new Uint8Array(count);
  const fixed = new Uint8Array(count);
  const push = new Float32Array(count).fill(0.5);
  const feet = falls
    .filter(({ bends }) => bends[0][bends[0].length - 1].y < LEVEL + 1 && bends[0][0].y > LEVEL + 6)
    .flatMap(({ lip }) => lip);
  for (let j = 0; j < deep; j++)
    for (let i = 0; i < wide; i++) {
      const [x, z] = middle(i, j);
      const at = j * wide + i;
      if (
        !lower.some(
          ({ box, rings }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && inPolygons([rings], x, z),
        )
      )
        continue;
      wet[at] = 1;
      const source = feet.some((p) => Math.hypot(p.x + p.nx * FROM_FALLS - x, p.z + p.nz * FROM_FALLS - z) < CELL);
      if (source || !j) {
        fixed[at] = 1;
        push[at] = source ? 0 : 1;
      }
    }
  for (let round = 0; round < ROUNDS; round++)
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < wide; i++) {
        const at = j * wide + i;
        if (!wet[at] || fixed[at]) continue;
        let [sum, n] = [0, 0];
        if (i && wet[at - 1]) [sum, n] = [sum + push[at - 1], n + 1];
        if (i < wide - 1 && wet[at + 1]) [sum, n] = [sum + push[at + 1], n + 1];
        if (j && wet[at - wide]) [sum, n] = [sum + push[at - wide], n + 1];
        if (j < deep - 1 && wet[at + wide]) [sum, n] = [sum + push[at + wide], n + 1];
        if (n) push[at] += OVER * (sum / n - push[at]);
      }

  const row = wide + 1;
  const across = new Float32Array(row * (deep + 1)).fill(Number.NaN);
  const queue = [];
  const [pi, pj] = PARLIAMENT.map((v, k) => Math.round((v - REACH[k]) / CELL));
  across[pj * row + pi] = 0;
  queue.push(pj * row + pi);
  /**
   * @param {number} a
   * @param {number} b
   */
  const flux = (a, b) => (wet[a] && wet[b] ? push[b] - push[a] : 0);
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    const [i, j] = [at % row, Math.floor(at / row)];
    /**
     * @param {number} next
     * @param {number} a
     * @param {number} b
     * @param {number} sign
     */
    const step = (next, a, b, sign) => {
      if (!Number.isNaN(across[next]) || !(wet[a] || wet[b])) return;
      across[next] = across[at] + sign * flux(a, b);
      queue.push(next);
    };
    if (i > 0 && i < wide) {
      if (j < deep) step(at + row, j * wide + i - 1, j * wide + i, 1);
      if (j > 0) step(at - row, (j - 1) * wide + i - 1, (j - 1) * wide + i, -1);
    }
    if (j > 0 && j < deep) {
      if (i < wide) step(at + 1, (j - 1) * wide + i, j * wide + i, -1);
      if (i > 0) step(at - 1, (j - 1) * wide + i - 1, j * wide + i - 1, 1);
    }
  }

  /**
   * @param {number} i
   * @param {number} j
   */
  const corner = (i, j) => {
    const near = [
      [i - 1, j - 1],
      [i, j - 1],
      [i - 1, j],
      [i, j],
    ].flatMap(([a, b]) => (a >= 0 && b >= 0 && a < wide && b < deep && wet[b * wide + a] ? [push[b * wide + a]] : []));
    return near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0;
  };
  const home = corner(pi, pj);
  const pace =
    Math.hypot(corner(pi + 1, pj) - corner(pi - 1, pj), corner(pi, pj + 1) - corner(pi, pj - 1)) / (2 * CELL);
  const scale = 1 / (pace || 1);
  /** @type {{ x: number, z: number, along: number, across: number }[]} */
  const points = [];
  const ids = new Int32Array(across.length).fill(-1);
  /** @type {number[]} */
  const cells = [];
  /**
   * @param {number} i
   * @param {number} j
   */
  const id = (i, j) => {
    const at = j * row + i;
    if (ids[at] < 0) {
      ids[at] = points.length;
      const w = across[at];
      points.push({
        ...{ x: REACH[0] + i * CELL, z: REACH[1] + j * CELL },
        ...{ along: corner(i, j) * scale, across: (Number.isNaN(w) ? 0 : w) * scale },
      });
    }
    return ids[at];
  };
  for (let j = 0; j < deep; j++)
    for (let i = 0; i < wide; i++)
      if (wet[j * wide + i]) cells.push(id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j));
  return { points, cells, home: home * scale };
}
