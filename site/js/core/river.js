import { CHUTES, FALLS, HOGS_BACK, shapeChute, shapeFall } from './falls.js';
import { inPolygons, inRing } from './geom.js';
import { eachVertex } from './valley.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {number | number[]} Level */
/** @typedef {{ rings: number[][], level: Level, box: number[] }} Sheet */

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
export const levelOn = (level, x, z) =>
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
export const inBox = (box, x, z) => x >= box[0] && z >= box[1] && x <= box[2] && z <= box[3];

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
