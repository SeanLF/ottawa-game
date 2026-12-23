import { BEDDING, bedAt, nearParliament, RIM } from './cliffs.js';
import { pastRavine } from './locks.js';
import { chance } from './lots.js';
import { PATH } from './shore.js';
import { valleyOf } from './valley.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {import('./waterline.js').Shores} Shores */
/** @typedef {ReturnType<typeof makeRock>} Rock */
/** @typedef {{ x: number, z: number, y: number }} Corner */

export const FINER = 4;
export const KEEP = 3;
const PATCH = 5;
const DEEP = [
  [2, 1, 2],
  [1, 2, 2],
  [2, 2, 1],
  [1, 1, 2, 1],
  [1, 2, 1, 1],
];
const LONG = [[3, 2], [2, 3], [2, 1, 2], [1, 4], [4, 1], [5]];
const JITTER = 0.42;
const WILD = 2.6;
const STEEP = 0.5;
const VERGE = 1;
const DUG = 0.4;
const SIDES = [
  { by: [0, -1], ends: [1, 0] },
  { by: [1, 0], ends: [2, 1] },
  { by: [0, 1], ends: [3, 2] },
  { by: [-1, 0], ends: [0, 3] },
];

/**
 * @param {number[][]} ways
 * @param {number} seed
 * @param {number} salt
 * @param {number} at
 */
function part(ways, seed, salt, at) {
  let from = 0;
  for (const long of ways[Math.floor(chance(seed, salt) * ways.length)]) {
    if (at < from + long) return [from, from + long];
    from += long;
  }
  return [0, PATCH];
}

/**
 * @param {number} i
 * @param {number} j
 * @param {boolean} lying
 * @returns {number[]}
 */
export function pieceOf(i, j, lying) {
  const [m, n] = [i, j].map((v) => Math.floor(v / PATCH) * PATCH);
  const [along, deep] = lying ? [i - m, j - n] : [j - n, i - m];
  const seed = m * 7919 + n * 104729;
  const [v0, v1] = part(DEEP, seed, 1, deep);
  const [u0, u1] = part(LONG, seed + v0 * 31, 2, along);
  return lying ? [m + u0, n + v0, m + u1, n + v1] : [m + v0, n + u0, m + v1, n + u1];
}

/**
 * @param {Valley} valley
 * @param {Pick<Shores, 'shore'>} shores
 * @param {(x: number, z: number) => number} away
 */
export function makeRock(valley, { shore }, away) {
  const { origin, step } = valley;
  const size = step / FINER;
  const { heightAt } = valley;
  const shoreAt = valleyOf({ ...valley, heights: shore }).heightAt;
  /** @type {Map<number, number>} */
  const tops = new Map();
  /** @type {Map<number, boolean>} */
  const lying = new Map();

  /**
   * @param {number} x
   * @param {number} z
   */
  const fall = (x, z) =>
    [heightAt(x + 3, z) - heightAt(x - 3, z), heightAt(x, z + 3) - heightAt(x, z - 3)].map((d) => d / 6);
  /**
   * @param {number} i
   * @param {number} j
   */
  function lies(i, j) {
    const [m, n] = [i, j].map((v) => Math.floor(v / PATCH));
    const key = m * 65536 + n;
    let is = lying.get(key);
    if (is === undefined) {
      const [dx, dz] = fall(origin[0] + (m + 0.5) * PATCH * size, origin[1] + (n + 0.5) * PATCH * size);
      is = Math.abs(dz) >= Math.abs(dx);
      lying.set(key, is);
    }
    return is;
  }

  /** @param {number[]} piece */
  function topOf([x0, z0, x1, z1]) {
    const x = origin[0] + ((x0 + x1) / 2) * size;
    const z = origin[1] + ((z0 + z1) / 2) * size;
    if (!nearParliament(x, z) || valley.kindAt(x, z) !== 'cliff') return Number.NaN;
    const h = heightAt(x, z);
    const r = (Math.hypot(x1 - x0, z1 - z0) / 2 + JITTER * Math.SQRT2) * size;
    if (h < BEDDING[0].low || h > RIM || pastRavine(x, z) < r || away(x, z) < KEEP + r) return Number.NaN;
    const deep = (Math.min(x1 - x0, z1 - z0) / 2 + JITTER) * size;
    if (shoreAt(x, z) < PATH.off + PATH.half + VERGE + deep && h < PATH.high + 2) return Number.NaN;
    const seed = x0 * 104729 + z0 * 7919;
    if (Math.hypot(...fall(x, z)) < STEEP + chance(seed, 3) * 0.5) return Number.NaN;
    return bedAt(Math.min(RIM - 0.4, h + (chance(seed, 4) - 0.5) * WILD));
  }
  /**
   * @param {number} i
   * @param {number} j
   */
  function top(i, j) {
    const piece = pieceOf(i, j, lies(i, j));
    const key = piece[0] * 65536 + piece[1];
    let y = tops.get(key);
    if (y === undefined) {
      y = topOf(piece);
      tops.set(key, y);
    }
    return y;
  }
  /** @type {Map<number, boolean>} */
  const broken = new Map();
  /**
   * @param {number} i
   * @param {number} j
   */
  function breaks(i, j) {
    const key = i * 65536 + j;
    const old = broken.get(key);
    if (old !== undefined) return old;
    let is = false;
    if (nearParliament(origin[0] + i * step, origin[1] + j * step))
      for (let k = 0; k < FINER * FINER && !is; k++)
        is = !Number.isNaN(top(i * FINER + (k % FINER), j * FINER + Math.floor(k / FINER)));
    broken.set(key, is);
    return is;
  }
  return {
    ...{ size, top },
    /**
     * @param {number} i
     * @param {number} j
     */
    near: (i, j) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => breaks(i + a, j + b))),
    /**
     * @param {number} x
     * @param {number} z
     */
    at: (x, z) =>
      nearParliament(x, z) ? top(Math.floor((x - origin[0]) / size), Math.floor((z - origin[1]) / size)) : Number.NaN,
  };
}

/**
 * @param {Valley} valley
 * @param {Rock} rock
 * @param {number[][]} cells
 */
export function layRock({ origin, side, tiles, heightAt }, { size, top }, cells) {
  /** @param {number[]} cell */
  const place = ([t, i, j]) => [tiles[t * 2] * side + i, tiles[t * 2 + 1] * side + j];
  const split = new Set(cells.map((cell) => place(cell).join()));
  /**
   * @param {number} i
   * @param {number} j
   */
  const inside = (i, j) => split.has(`${Math.floor(i / FINER)},${Math.floor(j / FINER)}`);
  /** @type {Map<number, Corner>} */
  const known = new Map();
  /**
   * @param {number} i
   * @param {number} j
   * @returns {Corner}
   */
  function corner(i, j) {
    const key = i * 65536 + j;
    const old = known.get(key);
    if (old) return old;
    const round = [i - 1, i].flatMap((a) => [j - 1, j].map((b) => [a, b]));
    const free = round.every(([a, b]) => inside(a, b));
    const seed = i * 7919 + j * 104729;
    const [u, v] = [5, 6].map((salt) => (free ? (chance(seed, salt) - 0.5) * 2 * JITTER : 0));
    const [x, z] = [origin[0] + (i + u) * size, origin[1] + (j + v) * size];
    const tops = free ? round.map(([a, b]) => top(a, b)).filter((y) => !Number.isNaN(y)) : [];
    const made = { x, z, y: Math.min(heightAt(x, z), ...(tops.length ? [Math.max(...tops)] : [])) };
    known.set(key, made);
    return made;
  }
  /** @type {{ position: number[], normal: number[], edge: number[] }} */
  const stone = { position: [], normal: [], edge: [] };
  /** @type {{ corners: Corner[], from: number[], at: number[] }[]} */
  const turf = [];
  /**
   * @param {number[][]} points
   * @param {number[]} normal
   * @param {number[]} edges
   */
  const face = (points, normal, edges) => {
    for (let k = 2; k < points.length; k++)
      for (const q of [0, k - 1, k]) {
        stone.position.push(...points[q]);
        stone.normal.push(...normal);
        stone.edge.push(edges[q]);
      }
  };
  /**
   * @param {Corner} a
   * @param {Corner} b
   * @param {number[]} high
   * @param {number[]} low
   */
  function riser(a, b, high, low) {
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    face(
      [
        [a.x, low[0], a.z],
        [b.x, low[1], b.z],
        [b.x, high[1], b.z],
        [a.x, high[0], a.z],
      ],
      [(a.z - b.z) / l, 0, (b.x - a.x) / l],
      [1, 1, 1, 1],
    );
  }
  for (const cell of cells) {
    const [ci, cj] = place(cell);
    for (let j = cj * FINER; j < (cj + 1) * FINER; j++)
      for (let i = ci * FINER; i < (ci + 1) * FINER; i++) {
        const corners = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
        const y = top(i, j);
        if (Number.isNaN(y)) {
          const middle = [origin[0] + (i + 0.5) * size, origin[1] + (j + 0.5) * size];
          if (pastRavine(middle[0], middle[1]) > 0) turf.push({ corners, from: cell, at: [i, j] });
          continue;
        }
        const beside = SIDES.map(({ by }) => (inside(i + by[0], j + by[1]) ? top(i + by[0], j + by[1]) : Number.NaN));
        const open = beside.map((next, k) => {
          const [a, b] = SIDES[k].ends.map((q) => corners[q]);
          return Number.isNaN(next) ? y > Math.min(a.y, b.y) + 0.2 : next < y - 0.2;
        });
        const across = [3, 0, 1, 2].map((k, q) => (open[k] || open[q] ? 1 : 0));
        face(
          [0, 3, 2, 1].map((q) => [corners[q].x, y, corners[q].z]),
          [0, 1, 0],
          [0, 3, 2, 1].map((q) => across[q]),
        );
        beside.forEach((next, k) => {
          const [a, b] = SIDES[k].ends.map((q) => corners[q]);
          if (next < y) riser(a, b, [y, y], [next, next]);
          if (!Number.isNaN(next)) return;
          if (y > a.y || y > b.y) riser(a, b, [y, y], [Math.min(y, a.y) - DUG, Math.min(y, b.y) - DUG]);
          if (y < a.y || y < b.y) riser(b, a, [Math.max(y, b.y), Math.max(y, a.y)], [y, y]);
        });
      }
  }
  return { stone, turf };
}
