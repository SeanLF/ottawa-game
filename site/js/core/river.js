import { CHUTES, FALLS, HOGS_BACK, shapeChute, shapeFall } from './falls.js';
import { inPolygons, inRing } from './geom.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {number | number[]} Level */
/** @typedef {{ rings: number[][], level: Level, box: number[] }} Sheet */
/**
 * @typedef {object} Shores
 * @property {Float32Array} level
 * @property {Float32Array} shore
 */

const REACH = 30;
const FAR = 99;
const OPEN = 0.02;
const GORGE = [180, 5950, 5976];
const BELOW_GORGE = [-16, 5890, 20, 5890, 123, 5918, 146, 5924, 163, 5929, 188, 5937];

/** @type {{ kind: string, ring: number[] }[]} */
const ISLANDS = [
  {
    kind: 'forest',
    ring: [
      ...[-1250, 360, -1262, 440, -1370, 560, -1380, 592, -1385, 650, -1400, 660, -1560, 715, -1700, 720, -1760, 665],
      ...[-1860, 610, -1910, 480, -1880, 360, -1830, 330, -1640, 370, -1560, 440, -1480, 400, -1300, 385],
    ],
  },
  {
    kind: 'bare',
    ring: [
      ...[-1225, 365, -1110, 318, -985, 262, -815, 222, -800, 250, -905, 335, -1015, 460, -1108, 585, -1110, 640],
      ...[-1160, 664, -1250, 664, -1355, 682, -1378, 655, -1374, 595, -1362, 562, -1300, 505, -1252, 440, -1250, 385],
    ],
  },
];

/**
 * @param {number[]} level
 * @param {number} x
 * @param {number} z
 */
const downRapid = ([, , x0, z0, x1, z1], x, z) =>
  ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2);

/**
 * @param {Level} level
 * @param {number} x
 * @param {number} z
 */
const levelOn = (level, x, z) =>
  typeof level === 'number'
    ? level
    : level[0] + (level[1] - level[0]) * Math.max(0, Math.min(1, downRapid(level, x, z)));

/** @param {number[][]} rings */
function boxOf([ring]) {
  const box = [ring[0], ring[1], ring[0], ring[1]];
  for (let i = 0; i < ring.length; i += 2) {
    box[0] = Math.min(box[0], ring[i]);
    box[1] = Math.min(box[1], ring[i + 1]);
    box[2] = Math.max(box[2], ring[i]);
    box[3] = Math.max(box[3], ring[i + 1]);
  }
  return box;
}

/**
 * @param {number[]} box
 * @param {number} x
 * @param {number} z
 */
const inBox = (box, x, z) => x >= box[0] && z >= box[1] && x <= box[2] && z <= box[3];

/**
 * @param {Valley} valley
 * @param {(x: number, z: number, at: number) => void} visit
 * @param {number[]} box
 */
function eachVertex({ origin, step, side, tiles }, visit, box = [-1e9, -1e9, 1e9, 1e9]) {
  const row = side + 1;
  const wide = side * step;
  for (let t = 0; t < tiles.length / 2; t++) {
    const x0 = origin[0] + tiles[t * 2] * wide;
    const z0 = origin[1] + tiles[t * 2 + 1] * wide;
    if (x0 > box[2] || z0 > box[3] || x0 + wide < box[0] || z0 + wide < box[1]) continue;
    const from = [Math.max(0, Math.ceil((box[0] - x0) / step)), Math.max(0, Math.ceil((box[1] - z0) / step))];
    const to = [Math.min(side, Math.floor((box[2] - x0) / step)), Math.min(side, Math.floor((box[3] - z0) / step))];
    for (let j = from[1]; j <= to[1]; j++)
      for (let i = from[0]; i <= to[0]; i++) visit(x0 + i * step, z0 + j * step, (t * row + j) * row + i);
  }
}

/**
 * @param {Valley} valley
 * @param {Sheet} sheet
 * @param {Shores} out
 */
function flood({ origin, step, side, tileAt }, { rings, level, box }, out) {
  const row = side + 1;
  const first = Math.floor((box[1] - origin[1]) / step);
  /** @type {number[][]} */
  const crossings = Array.from({ length: Math.ceil((box[3] - box[1]) / step) + 2 }, () => []);
  for (const ring of rings)
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]];
      const top = Math.ceil((Math.min(az, bz) - origin[1]) / step);
      for (let line = top; line * step + origin[1] < Math.max(az, bz); line++) {
        const z = line * step + origin[1];
        if (az > z !== bz > z) crossings[line - first].push(ax + ((bx - ax) * (z - az)) / (bz - az));
      }
    }
  crossings.forEach((xs, k) => {
    xs.sort((a, b) => a - b);
    const line = k + first;
    const z = line * step + origin[1];
    for (let c = 0; c + 1 < xs.length; c += 2) {
      const to = Math.floor((xs[c + 1] - origin[0]) / step);
      for (let i = Math.ceil((xs[c] - origin[0]) / step); i <= to; i++) {
        const wet = levelOn(level, i * step + origin[0], z);
        const column = Math.floor(i / side);
        const deep = Math.floor(line / side);
        const [a, b] = [i - column * side, line - deep * side];
        for (const [u, p] of a
          ? [[column, a]]
          : [
              [column, 0],
              [column - 1, side],
            ])
          for (const [v, q] of b
            ? [[deep, b]]
            : [
                [deep, 0],
                [deep - 1, side],
              ]) {
            const t = tileAt(u, v);
            if (t < 0) continue;
            const at = (t * row + q) * row + p;
            out.level[at] = wet;
            out.shore[at] = -FAR;
          }
      }
    }
  });
}

/**
 * @param {Valley} valley
 * @param {Sheet[]} sheets
 * @returns {Shores}
 */
export function shoresOf(valley, sheets) {
  const out = {
    level: new Float32Array(valley.heights.length).fill(Number.NaN),
    shore: new Float32Array(valley.heights.length).fill(FAR),
  };
  const rapids = sheets.flatMap((s) => (typeof s.level === 'number' ? [] : [{ box: s.box, level: s.level }]));
  /**
   * @param {number} x
   * @param {number} z
   */
  const seam = (x, z) =>
    rapids.some(({ box, level }) => {
      if (!inBox([box[0] - 2, box[1] - 2, box[2] + 2, box[3] + 2], x, z)) return false;
      const t = downRapid(level, x, z);
      return Math.abs(t) < OPEN || Math.abs(t - 1) < OPEN;
    });
  for (const sheet of sheets) flood(valley, sheet, out);
  for (const { rings, level } of sheets)
    for (const ring of rings)
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]];
        if (seam(ax, az) && seam(bx, bz)) continue;
        const [dx, dz] = [bx - ax, bz - az];
        const span = dx * dx + dz * dz || 1;
        eachVertex(
          valley,
          (x, z, at) => {
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span));
            const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
            if (d >= Math.abs(out.shore[at])) return;
            const wet = out.shore[at] < 0;
            out.shore[at] = wet ? -d : d;
            if (!wet) out.level[at] = levelOn(level, ax + dx * t, az + dz * t);
          },
          [Math.min(ax, bx) - REACH, Math.min(az, bz) - REACH, Math.max(ax, bx) + REACH, Math.max(az, bz) + REACH],
        );
      }
  return out;
}

/**
 * @param {{ water: number[][][], levels: Level[] }} plan
 */
export function makeRiver({ water, levels }) {
  /** @type {Sheet[]} */
  const sheets = water.map((rings, i) => ({ rings, level: levels[i], box: boxOf(rings) }));
  const falls = FALLS.map(shapeFall);
  const chutes = CHUTES.map(shapeChute);
  const cascade = shapeChute(HOGS_BACK);
  const gorge = sheets.find(
    ({ rings, box }) => inBox(box, GORGE[0], GORGE[1]) && inPolygons([rings], GORGE[0], GORGE[1]),
  );
  const lower = shapeChute({ ...HOGS_BACK, line: BELOW_GORGE });

  /**
   * @param {number} x
   * @param {number} z
   */
  const inGorge = (x, z) =>
    Boolean(gorge) && z < GORGE[2] && z > 5880 && x > -30 && x < 240 && inRing(gorge?.rings[0] ?? [], x, z);
  /**
   * @param {number} x
   * @param {number} z
   */
  function cascadeAt(x, z) {
    const { s } = cascade.nearest(x, z);
    const ragged = Math.sin(x * 0.31 + z * 0.17) * 3 + Math.sin(z * 0.43 - x * 0.12) * 2.5;
    const y = cascade.heightAlong(s + ragged);
    const near = Math.min(1, lower.nearest(x, z).far / 7);
    return HOGS_BACK.foot + (y - HOGS_BACK.foot) * near * near * (3 - 2 * near);
  }
  /**
   * @param {number} x
   * @param {number} z
   */
  function rushingAt(x, z) {
    for (const shape of [...falls, ...chutes]) {
      const y = shape.surfaceAt(x, z);
      if (y !== undefined) return y;
    }
    return inGorge(x, z) ? cascadeAt(x, z) : undefined;
  }
  return {
    ...{ sheets, falls, chutes, cascadeAt, inGorge, rushingAt },
    /**
     * @param {number} x
     * @param {number} z
     */
    surfaceAt(x, z) {
      const rushing = rushingAt(x, z);
      if (rushing !== undefined) return rushing;
      const sheet = sheets.find(({ box, rings }) => inBox(box, x, z) && inPolygons([rings], x, z));
      return sheet && levelOn(sheet.level, x, z);
    },
  };
}

/** @typedef {ReturnType<typeof makeRiver>} River */

/**
 * @param {Valley} valley
 * @param {River} river
 * @returns {Valley['heights']}
 */
export function carve(valley, { falls, chutes, cascadeAt, inGorge }) {
  const heights = valley.heights.slice();
  for (const { box, surfaceAt } of falls)
    eachVertex(
      valley,
      (x, z, at) => {
        const y = surfaceAt(x, z);
        if (y !== undefined) heights[at] = Math.min(heights[at], y - 2);
      },
      box,
    );
  for (const chute of chutes) {
    const bank = chute.wide / 2;
    for (let s = 0; s <= chute.length; s += 40) {
      const at = chute.pointAt(s);
      eachVertex(
        valley,
        (x, z, i) => {
          const { far, s: here } = chute.nearest(x, z);
          if (far > bank + 14 || here < 2 || here > chute.length - 6) return;
          const y = chute.heightAlong(here);
          const out = far - bank;
          const [low, high] =
            out < 0 ? [y - 1.2, y - 0.9] : [y + 0.5 - Math.max(0, out - 5) * 0.6, y + 0.5 + out * 0.9];
          heights[i] = Math.max(low, Math.min(high, heights[i]));
        },
        [at[0] - 45, at[1] - 45, at[0] + 45, at[1] + 45],
      );
    }
  }
  eachVertex(
    valley,
    (x, z, at) => {
      if (inGorge(x, z)) heights[at] = Math.min(heights[at], cascadeAt(x, z) - 1.4);
      else {
        const beside = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => {
          const [u, v] = [x + Math.cos(k * 0.785) * 7, z + Math.sin(k * 0.785) * 7];
          return inGorge(u, v) ? [cascadeAt(u, v) + 0.9] : [];
        });
        if (beside.length) heights[at] = Math.max(heights[at], ...beside);
      }
    },
    [-40, 5880, 245, 5985],
  );
  return heights;
}

/**
 * @param {Valley} valley
 * @returns {Pick<Valley, 'names' | 'kinds'>}
 */
export function islandKinds(valley) {
  const names = [...valley.names, 'bare'];
  const kinds = valley.kinds.slice();
  for (const { kind, ring } of ISLANDS)
    eachVertex(
      valley,
      (x, z, at) => {
        if (inRing(ring, x, z)) kinds[at] = names.indexOf(kind);
      },
      boxOf([ring]),
    );
  return { names, kinds };
}
