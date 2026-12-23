import { chance } from './lots.js';

/**
 * @typedef {object} Fall
 * @property {string} name
 * @property {number} top
 * @property {number} foot
 * @property {number[]} lip
 * @property {number} ledges
 * @property {number} tread
 * @property {number} ragged
 * @property {number} above
 * @property {number} below
 */
/** @typedef {{ x: number, z: number, nx: number, nz: number, s: number }} LipPoint */
/** @typedef {{ d: number, y: number }} Bend */

const EVERY = 1.6;
const SMOOTH = 5;
const CURTAIN = [0.06, 0.25, 0.55, 1];

/** @type {Fall[]} */
export const FALLS = [
  {
    name: 'Chaudière Falls',
    ...{ top: -17, foot: -24, ledges: 3, tread: 4.5, ragged: 6, above: 56, below: 27 },
    lip: [
      ...[-1636, 384, -1665, 383, -1700, 381, -1735, 384, -1770, 382, -1802, 394, -1836, 418, -1866, 446],
      ...[-1879, 480, -1880, 514, -1868, 548, -1846, 576, -1822, 594],
    ],
  },
  {
    name: 'Little Chaudière Falls',
    ...{ top: -17, foot: -24, ledges: 3, tread: 3.5, ragged: 3, above: 34, below: 24 },
    lip: [-1706, 508, -1682, 497, -1655, 490, -1630, 500, -1612, 520],
  },
  {
    name: 'Hull chutes',
    ...{ top: -17, foot: -24, ledges: 4, tread: 5.5, ragged: 5, above: 34, below: 30 },
    lip: [-1786, 160, -1762, 190, -1735, 216, -1704, 240, -1674, 262, -1640, 284, -1606, 300],
  },
  {
    name: 'Rideau Falls, west',
    ...{ top: -13, foot: -24, ledges: 1, tread: 0, ragged: 0.7, above: 14, below: 9 },
    lip: [152, -1684, 158, -1690.5, 170, -1704.5, 182, -1718, 188, -1724],
  },
  {
    name: 'Rideau Falls, east',
    ...{ top: -13, foot: -24, ledges: 1, tread: 0, ragged: 0.9, above: 14, below: 9 },
    lip: [233, -1804, 239, -1815, 254, -1844, 270, -1874, 274, -1881],
  },
];

/**
 * @param {number} v
 * @param {number} salt
 */
const wander = (v, salt) => {
  const i = Math.floor(v);
  const f = v - i;
  const u = f * f * (3 - 2 * f);
  return chance(i + 5000, salt) * (1 - u) + chance(i + 5001, salt) * u;
};

/** @param {number[]} line */
function rounded(line) {
  let p = line;
  for (let round = 0; round < 3; round++) {
    const next = [p[0], p[1]];
    for (let i = 0; i + 3 < p.length; i += 2)
      for (const t of [0.25, 0.75]) next.push(p[i] + (p[i + 2] - p[i]) * t, p[i + 1] + (p[i + 3] - p[i + 1]) * t);
    next.push(p[p.length - 2], p[p.length - 1]);
    p = next;
  }
  return p;
}

/**
 * @param {Fall} fall
 * @returns {LipPoint[]}
 */
function lipOf(fall) {
  const p = rounded(fall.lip);
  /** @type {number[][]} */
  const even = [];
  let left = 0;
  for (let i = 2; i < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
    const length = Math.hypot(bx - ax, bz - az);
    for (; left < length; left += EVERY)
      even.push([ax + ((bx - ax) * left) / length, az + ((bz - az) * left) / length]);
    left -= length;
  }
  return even.map(([x, z], i) => {
    const a = even[Math.max(0, i - SMOOTH)];
    const b = even[Math.min(even.length - 1, i + SMOOTH)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / length;
    const nz = -(b[0] - a[0]) / length;
    const s = i * EVERY;
    const out = fall.ragged * (wander(s / 19, 3) * 1.5 + wander(s / 6, 5) * 0.5 - 1);
    return { x: x + nx * out, z: z + nz * out, nx, nz, s };
  });
}

/**
 * @param {Fall} fall
 * @param {number} s
 * @returns {Bend[]}
 */
function profileOf(fall, s) {
  const { top, foot, ledges, tread, above, below } = fall;
  const shares = Array.from({ length: ledges }, (_, k) => 0.55 + wander(s / 15, 11 + k));
  const all = shares.reduce((sum, v) => sum + v, 0);
  const bends = [
    { d: -above, y: top },
    { d: -5, y: top - 0.05 },
    { d: -1.2, y: top - 0.22 },
    { d: 0, y: top - 0.4 },
  ];
  let d = 0;
  let y = top - 0.4;
  shares.forEach((share, k) => {
    const last = k === ledges - 1;
    const down = ((top - 0.4 - foot - 0.25 * (ledges - 1)) * share) / all;
    const out = 0.7 + down * 0.17;
    for (const f of CURTAIN) bends.push({ d: d + out * Math.sqrt(f), y: y - down * f });
    d += out;
    y -= down;
    if (last) return;
    d += 0.6 + tread * wander(s / 11, 31 + k);
    y -= 0.25;
    bends.push({ d, y });
  });
  bends.push({ d: d + 4, y: foot }, { d: d + below, y: foot });
  return bends;
}

/**
 * @param {Bend[]} bends
 * @param {number} d
 */
function heightOn(bends, d) {
  let k = 1;
  while (k < bends.length - 1 && bends[k].d < d) k++;
  const [a, b] = [bends[k - 1], bends[k]];
  return a.y + (b.y - a.y) * Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d || 1)));
}

/**
 * @param {Fall} fall
 * @returns {{ box: number[], lip: LipPoint[], bends: Bend[][], surfaceAt: (x: number, z: number) => number | undefined }}
 */
export function shapeFall(fall) {
  const lip = lipOf(fall);
  const bends = lip.map(({ s }) => profileOf(fall, s));
  const reach = Math.max(fall.above, ...bends.map((b) => b[b.length - 1].d));
  const box = [
    Math.min(...lip.map((p) => p.x)) - reach,
    Math.min(...lip.map((p) => p.z)) - reach,
    Math.max(...lip.map((p) => p.x)) + reach,
    Math.max(...lip.map((p) => p.z)) + reach,
  ];
  return {
    box,
    lip,
    bends,
    surfaceAt(x, z) {
      if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) return undefined;
      let best = 0;
      let near = Number.POSITIVE_INFINITY;
      lip.forEach((p, i) => {
        const d = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d >= near) return;
        near = d;
        best = i;
      });
      if (best < 3 || best > lip.length - 4) return undefined;
      const p = lip[best];
      const d = (x - p.x) * p.nx + (z - p.z) * p.nz;
      const line = bends[best];
      return d < line[0].d || d > line[line.length - 1].d ? undefined : heightOn(line, d);
    },
  };
}

/**
 * @typedef {object} Chute
 * @property {string} name
 * @property {number} top
 * @property {number} foot
 * @property {number} wide
 * @property {number} steps
 * @property {number[]} line
 */

/** @type {Chute[]} */
export const CHUTES = [
  {
    name: 'Rideau Falls side channel',
    ...{ top: -13, foot: -24, wide: 5, steps: 12 },
    line: [178, -1656, 162, -1661, 147, -1669, 135, -1682, 126, -1697, 113, -1708, 103, -1722, 100, -1738, 96, -1750],
  },
  {
    name: 'Hog’s Back side channel',
    ...{ top: -1.2, foot: -6, wide: 5, steps: 9 },
    line: [212, 5984, 226, 5966, 229, 5946, 214, 5926, 196, 5909, 172, 5897, 146, 5892, 116, 5890, 88, 5892, 60, 5884],
  },
  {
    name: 'Victoria Island chute',
    ...{ top: -17, foot: -24, wide: 9, steps: 6 },
    line: [-1140, 646, -1122, 634, -1116, 618, -1117, 604, -1112, 590],
  },
  {
    name: 'Asinabka channel',
    ...{ top: -17, foot: -24, wide: 8, steps: 6 },
    line: [-1384, 596, -1380, 582, -1374, 570, -1366, 560, -1354, 550],
  },
];

/** @type {Chute} */
export const HOGS_BACK = {
  name: 'Hog’s Back Falls',
  ...{ top: -1.2, foot: -6, wide: 60, steps: 6 },
  line: [192, 5984, 184, 5962, 168, 5940, 140, 5922, 100, 5911, 50, 5900, 4, 5891, -16, 5889],
};

/**
 * @param {Chute} chute
 */
export function shapeChute({ top, foot, wide, steps, line }) {
  /** @type {{ ax: number, az: number, dx: number, dz: number, length: number, s: number }[]} */
  const pieces = [];
  let all = 0;
  for (let i = 2; i < line.length; i += 2) {
    const [ax, az] = [line[i - 2], line[i - 1]];
    const [dx, dz] = [line[i] - ax, line[i + 1] - az];
    const length = Math.hypot(dx, dz);
    pieces.push({ ax, az, dx, dz, length, s: all });
    all += length;
  }
  /** @param {number} share */
  const down = (share) => {
    const at = Math.max(0, Math.min(1, share)) * steps;
    const k = Math.min(steps - 1, Math.floor(at));
    const f = at - k;
    const edge = Math.max(0, Math.min(1, (f - 0.62) / 0.3));
    return top + ((foot - top) * (k + f * 0.18 + edge * edge * (3 - 2 * edge) * 0.82)) / steps;
  };
  /**
   * @param {number} x
   * @param {number} z
   */
  const nearest = (x, z) => {
    let far = Number.POSITIVE_INFINITY;
    let s = 0;
    for (const p of pieces) {
      const t = Math.max(0, Math.min(1, ((x - p.ax) * p.dx + (z - p.az) * p.dz) / (p.length * p.length)));
      const d = Math.hypot(x - p.ax - p.dx * t, z - p.az - p.dz * t);
      if (d >= far) continue;
      far = d;
      s = p.s + p.length * t;
    }
    return { far, s };
  };
  return {
    length: all,
    wide,
    nearest,
    heightAlong: (/** @type {number} */ s) => down(s / all),
    /** @param {number} s */
    pointAt(s) {
      const p = pieces.findLast((piece) => piece.s <= s) ?? pieces[0];
      const t = Math.min(1, (s - p.s) / p.length);
      return [p.ax + p.dx * t, p.az + p.dz * t, p.dx / p.length, p.dz / p.length];
    },
    /**
     * @param {number} x
     * @param {number} z
     */
    surfaceAt(x, z) {
      const { far, s } = nearest(x, z);
      return far > wide / 2 ? undefined : down(s / all);
    },
  };
}
