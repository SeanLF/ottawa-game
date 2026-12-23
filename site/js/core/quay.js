import { eachVertex } from './valley.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {import('./waterline.js').Outline} Outline */
/** @typedef {import('./waterline.js').Shores} Shores */
/** @typedef {{ level: import('./river.js').Level, line: number[] }} Wall */

export const QUAY = { high: 1.35, flat: 10 };
const HIDDEN = 14;
const INLAND = 4;
const PIECE = 6;
const SHORTEST = 24;
const TREES = { every: 13, off: 11.6, stray: 1.6 };
const STEPS = { every: 150, wide: 9, turn: 0.09 };

/** @param {number[]} line */
export const lengthOf = (line) => {
  let long = 0;
  for (let i = 2; i < line.length; i += 2) long += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  return long;
};

/** @param {number[]} line */
function inPieces(line) {
  const out = [line[0], line[1]];
  for (let i = 2; i < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE);
    for (let k = 1; k <= n; k++) out.push(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
  return out;
}

/**
 * @param {number[][]} runs
 */
function joined(runs) {
  /** @type {number[][]} */
  const out = [];
  /**
   * @param {number[]} a
   * @param {number[]} b
   */
  const meets = (a, b) => Math.hypot(a[a.length - 2] - b[0], a[a.length - 1] - b[1]) < 0.01;
  for (const run of runs) {
    const before = out.find((line) => meets(line, run));
    if (before) before.push(...run.slice(2));
    else out.push([...run]);
  }
  for (const line of out) {
    const after = out.findIndex((other) => other !== line && meets(line, other));
    if (after >= 0) line.push(...out.splice(after, 1)[0].slice(2));
  }
  return out;
}

/**
 * @param {Pick<Valley, 'kindAt'>} valley
 * @param {Outline[]} outlines
 * @returns {Wall[]}
 */
export function wallsOf({ kindAt }, outlines) {
  return outlines.flatMap(({ level, parts }) => {
    const pieces = parts.flatMap(({ line, shore }) => {
      if (!shore) return [];
      const p = inPieces(line);
      return Array.from({ length: p.length / 2 - 1 }, (_, i) => p.slice(i * 2, i * 2 + 4)).filter(
        ([ax, az, bx, bz]) => {
          const l = Math.hypot(bx - ax, bz - az);
          return (
            l > 0 &&
            kindAt((ax + bx) / 2 - ((bz - az) / l) * INLAND, (az + bz) / 2 + ((bx - ax) / l) * INLAND) === 'quay'
          );
        },
      );
    });
    return joined(pieces)
      .filter((line) => lengthOf(line) >= SHORTEST)
      .map((line) => ({ level, line }));
  });
}

/**
 * @param {Pick<Valley, 'heights'>} valley
 * @param {Shores} shores
 */
export const pastWalls = ({ heights }, { level, shore, walled }) =>
  heights.map((h, at) => (walled[at] && shore[at] <= 0 && shore[at] > -HIDDEN ? level[at] + QUAY.high : h));

/**
 * @param {number[]} line
 * @param {number} every
 * @param {(x: number, z: number, dx: number, dz: number, k: number, i: number) => void} visit
 */
function along(line, every, visit) {
  let left = every / 2;
  let k = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i], line[i + 1], line[i + 2], line[i + 3]];
    const l = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
    for (; left < l; left += every) visit(ax + dx * left, az + dz * left, dx, dz, k++, i);
    left -= l;
  }
}

/**
 * @param {Wall[]} walls
 * @param {(k: number, salt: number) => number} chance
 */
export function rowOfTrees(walls, chance) {
  /** @type {number[][]} */
  const out = [];
  for (const { line } of walls)
    along(line, TREES.every, (x, z, dx, dz, k) => {
      const seed = Math.round(x * 7 + z * 3) + k;
      const [off, on] = [TREES.off + (chance(seed, 71) - 0.5) * TREES.stray, (chance(seed, 72) - 0.5) * TREES.stray];
      out.push([x - dz * off + dx * on, z + dx * off + dz * on]);
    });
  return out;
}

/** @param {Wall[]} walls */
export function stepsOf(walls) {
  /** @type {{ level: import('./river.js').Level, x: number, z: number, dx: number, dz: number, wide: number }[]} */
  const out = [];
  for (const { level, line } of walls)
    along(line, STEPS.every, (_x, _z, _dx, _dz, _k, at) => {
      for (let i = at; i > 3 && i + 5 < line.length && i < at + 24; i += 2) {
        const ways = [-2, 0, 2].map((k) =>
          Math.atan2(line[i + k + 3] - line[i + k + 1], line[i + k + 2] - line[i + k]),
        );
        if (ways.some((a) => Math.abs(a - ways[1]) > STEPS.turn)) continue;
        const [dx, dz] = [Math.cos(ways[1]), Math.sin(ways[1])];
        const [x, z] = [(line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2];
        out.push({ level, x, z, dx, dz, wide: STEPS.wide });
        return;
      }
    });
  return out;
}

/**
 * @param {Valley} valley
 * @param {number[]} line
 * @param {number} reach
 * @param {(at: number, off: number, x: number, z: number) => void} visit
 */
export function eachBeside(valley, line, reach, visit) {
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i], line[i + 1], line[i + 2], line[i + 3]];
    const [dx, dz] = [bx - ax, bz - az];
    const span = dx * dx + dz * dz || 1;
    eachVertex(
      valley,
      (x, z, at) => {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span));
        const [u, v] = [ax + dx * t, az + dz * t];
        visit(at, Math.hypot(x - u, z - v), u, v);
      },
      [Math.min(ax, bx) - reach, Math.min(az, bz) - reach, Math.max(ax, bx) + reach, Math.max(az, bz) + reach],
    );
  }
}
