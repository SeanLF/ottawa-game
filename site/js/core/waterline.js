import { bent } from './bends.js';
import { inPolygons } from './geom.js';
import { inBox, levelOn } from './river.js';
import { eachVertex } from './valley.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {import('./river.js').River} River */
/** @typedef {{ line: number[], shore: boolean }} Part */
/** @typedef {{ level: import('./river.js').Level, parts: Part[] }} Outline */
/**
 * @typedef {object} Shores
 * @property {Float32Array} level
 * @property {Float32Array} shore
 */

const HARBOUR = -1.2;
const REACH = 30;
const FAR = 99;
const ROUND = 24;
const APART = 4;
const BESIDE = 1;
const COVE = 9;

/** @type {Record<string, { rise: number, run: number, coves: number }>} */
const EDGES = {
  none: { rise: 0.22, run: 7, coves: 1 },
  cliff: { rise: 0.38, run: 5, coves: 0.9 },
  quay: { rise: 0.3, run: 5, coves: 0 },
  beach: { rise: 0.12, run: 10, coves: 0.9 },
  meadow: { rise: 0.2, run: 7.5, coves: 1.5 },
  forest: { rise: 0.22, run: 7, coves: 1.7 },
  bare: { rise: 0.3, run: 6, coves: 1.3 },
};
const OPENS = { land: 1.2, bed: 0.35 };

/**
 * @param {number} x
 * @param {number} z
 */
const cove = (x, z) =>
  0.6 * Math.sin(x * 0.121 + 2.1 * Math.sin(z * 0.043)) * Math.cos(z * 0.109 - 1.7 * Math.sin(x * 0.037)) +
  0.4 * Math.sin(x * 0.27 - z * 0.19 + 1.9 * Math.sin((x + z) * 0.061));

/** @param {number[]} line */
function thinned(line) {
  const out = [line[0], line[1]];
  const last = line.length - 2;
  for (let i = 2; i < last; i += 2)
    if (Math.hypot(line[i] - out[out.length - 2], line[i + 1] - out[out.length - 1]) > APART)
      out.push(line[i], line[i + 1]);
  out.push(line[last], line[last + 1]);
  return out;
}

/** @param {number[]} line */
const reversed = (line) => line.map((_, i) => line[line.length - 2 - i + (i % 2) * 2]);

/**
 * @param {number[]} ring
 * @param {(x: number, z: number) => boolean} wet
 * @returns {Part[]}
 */
function partsOf(ring, wet) {
  /** @type {number[][]} */
  const points = [];
  for (let i = 0; i < ring.length; i += 2) {
    const last = points.at(-1) ?? [ring[ring.length - 2], ring[ring.length - 1]];
    if (Math.hypot(ring[i] - last[0], ring[i + 1] - last[1]) > 0.01) points.push([ring[i], ring[i + 1]]);
  }
  const n = points.length;
  if (n < 3) return [];
  const edges = points.map(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % n];
    const long = Math.hypot(bx - ax, bz - az);
    const middle = [(ax + bx) / 2, (az + bz) / 2];
    const [u, v] = [((bz - az) / long) * BESIDE, ((ax - bx) / long) * BESIDE];
    const left = wet(middle[0] + u, middle[1] + v);
    return { long, middle, left, inner: left && wet(middle[0] - u, middle[1] - v) };
  });
  const turned = edges.some(({ left, inner }) => left && !inner);
  const start = edges.reduce((best, { long, inner }, i) => {
    const than = edges[best];
    return inner === than.inner ? (long > than.long ? i : best) : inner ? i : best;
  }, 0);
  /** @type {Part[]} */
  const parts = [];
  /** @type {number[]} */
  let line = edges[start].inner ? [] : [...edges[start].middle];
  const close = () => {
    if (line.length > 3) parts.push({ line: line.length > 5 ? thinned(bent(line, ROUND)) : line, shore: true });
  };
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    const { long, middle, inner } = edges[i];
    line.push(...points[i]);
    if (inner) {
      close();
      parts.push({ line: [...points[i], ...points[(i + 1) % n]], shore: false });
      line = [];
    } else if (long >= ROUND || k === n) {
      line.push(...middle);
      close();
      line = [...middle];
    }
  }
  return turned ? parts : parts.map(({ line: p, shore }) => ({ line: reversed(p), shore }));
}

/**
 * @param {Pick<River, 'sheets' | 'falls'>} river
 * @returns {Outline[]}
 */
export function outlinesOf({ sheets, falls }) {
  const running = sheets.filter((sheet) => sheet.level !== HARBOUR);
  /**
   * @param {number} x
   * @param {number} z
   */
  const wet = (x, z) =>
    running.some(({ box, rings }) => inBox(box, x, z) && inPolygons([rings], x, z)) ||
    falls.some(({ surfaceAt }) => surfaceAt(x, z) !== undefined);
  return running.map(({ level, rings }) => ({ level, parts: rings.flatMap((ring) => partsOf(ring, wet)) }));
}

/**
 * @param {Valley} valley
 * @param {Part[]} parts
 * @param {(x: number, z: number, at: number) => void} visit
 */
function eachWet({ origin, step, side, tileAt }, parts, visit) {
  const row = side + 1;
  /** @type {Map<number, number[]>} */
  const crossings = new Map();
  for (const { line } of parts)
    for (let i = 0; i + 3 < line.length; i += 2) {
      const [ax, az, bx, bz] = [line[i], line[i + 1], line[i + 2], line[i + 3]];
      const top = Math.ceil((Math.min(az, bz) - origin[1]) / step);
      for (let k = top; k * step + origin[1] < Math.max(az, bz); k++) {
        const z = k * step + origin[1];
        if (az > z === bz > z) continue;
        const x = ax + ((bx - ax) * (z - az)) / (bz - az);
        const list = crossings.get(k);
        if (list) list.push(x);
        else crossings.set(k, [x]);
      }
    }
  for (const [k, xs] of crossings) {
    xs.sort((a, b) => a - b);
    const z = k * step + origin[1];
    const deep = Math.floor(k / side);
    const q = k - deep * side;
    const lines = q
      ? [[deep, q]]
      : [
          [deep, 0],
          [deep - 1, side],
        ];
    for (let c = 0; c + 1 < xs.length; c += 2) {
      const to = Math.floor((xs[c + 1] - origin[0]) / step);
      for (let i = Math.ceil((xs[c] - origin[0]) / step); i <= to; i++) {
        const column = Math.floor(i / side);
        const p = i - column * side;
        const columns = p
          ? [[column, p]]
          : [
              [column, 0],
              [column - 1, side],
            ];
        for (const [u, a] of columns)
          for (const [v, b] of lines) {
            const t = tileAt(u, v);
            if (t >= 0) visit(i * step + origin[0], z, (t * row + b) * row + a);
          }
      }
    }
  }
}

/**
 * @param {Valley} valley
 * @param {Pick<River, 'falls'>} river
 * @param {Outline[]} outlines
 * @returns {Shores}
 */
export function shoresOf(valley, { falls }, outlines) {
  const { heights, kinds, names } = valley;
  const level = new Float32Array(heights.length).fill(Number.NaN);
  const shore = new Float32Array(heights.length).fill(FAR);
  for (const sheet of outlines)
    eachWet(valley, sheet.parts, (x, z, at) => {
      level[at] = levelOn(sheet.level, x, z);
      shore[at] = -FAR;
    });
  for (const { box, surfaceAt } of falls)
    eachVertex(
      valley,
      (x, z, at) => {
        const y = surfaceAt(x, z);
        if (y === undefined) return;
        level[at] = y;
        shore[at] = -FAR;
      },
      box,
    );
  for (const sheet of outlines)
    for (const { line, shore: real } of sheet.parts) {
      if (!real) continue;
      for (let i = 0; i + 3 < line.length; i += 2) {
        const [ax, az, bx, bz] = [line[i], line[i + 1], line[i + 2], line[i + 3]];
        const [dx, dz] = [bx - ax, bz - az];
        const span = dx * dx + dz * dz || 1;
        eachVertex(
          valley,
          (x, z, at) => {
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span));
            const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
            if (d >= Math.abs(shore[at])) return;
            const under = shore[at] < 0;
            shore[at] = under ? -d : d;
            if (!under) level[at] = levelOn(sheet.level, ax + dx * t, az + dz * t);
          },
          [Math.min(ax, bx) - REACH, Math.min(az, bz) - REACH, Math.max(ax, bx) + REACH, Math.max(az, bz) + REACH],
        );
      }
    }
  const coves = names.map((name) => EDGES[name].coves);
  eachVertex(valley, (x, z, at) => {
    const off = Math.abs(shore[at]);
    if (off < COVE) shore[at] += coves[kinds[at]] * cove(x, z) * (1 - off / COVE);
  });
  return { level, shore };
}

/**
 * @param {Pick<Valley, 'heights' | 'kinds' | 'names'>} valley
 * @param {Shores} shores
 * @returns {Valley['heights']}
 */
export function meetWater({ heights, kinds, names }, { level, shore }) {
  const out = heights.slice();
  const edges = names.map((name) => EDGES[name]);
  for (let at = 0; at < out.length; at++) {
    const off = Math.abs(shore[at]);
    if (off >= REACH || Number.isNaN(level[at])) continue;
    const { rise, run } = edges[kinds[at]];
    const up = shore[at] > 0 ? 1 : -1;
    const least = Math.min(off, run) * rise;
    const most = least + Math.max(0, off - run) * (up > 0 ? OPENS.land : OPENS.bed);
    out[at] = level[at] + up * Math.max(least, Math.min(most, (heights[at] - level[at]) * up));
  }
  return out;
}
