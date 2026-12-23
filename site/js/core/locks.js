import { eachVertex } from './valley.js';

const TOP = [268, -2];
const FOOT = [22, -224];
const LENGTH = Math.hypot(FOOT[0] - TOP[0], FOOT[1] - TOP[1]);
const DOWN = [(FOOT[0] - TOP[0]) / LENGTH, (FOOT[1] - TOP[1]) / LENGTH];
const CANAL = -1.2;
const RIVER = -24;
const FULL = [0.12, 0.8, 0.3, 0.72, 0.15, 0.85, 0.35, 0.6];
const DROP = (CANAL - RIVER) / FULL.length;
const FREEBOARD = 0.55;
const BASIN = -7;
const LEDGE = -22.2;
const NATURAL = 26;
export const MITRE = 1.75;
export const BESIDE = 50;
const GREEN = 8;
const PIECE = 3;
const RISE = 1;

export const LOCKS = {
  ...{ count: FULL.length, first: 14, each: 38, half: 5, wall: 2.2, terrace: 14 },
  ...{ x: TOP[0], z: TOP[1], turn: Math.atan2(-DOWN[1], DOWN[0]), basin: BASIN, landing: 2.6, stairs: 6 },
  ...{ lane: 9.8, stair: 3, cheek: 6.4, parapet: { thick: 1.4, side: 10, top: 1.43 } },
  store: { from: 181, to: 214, back: -35.2, thick: 0.9, bench: -38, behind: -38.8, retain: 5.4 },
};
const LAST = LOCKS.first + LOCKS.count * LOCKS.each;
export const APPROACH = LAST + 16;

/**
 * @param {number} x
 * @param {number} z
 */
export function alongLocks(x, z) {
  const [dx, dz] = [x - TOP[0], z - TOP[1]];
  return { t: dx * DOWN[0] + dz * DOWN[1], a: -dx * DOWN[1] + dz * DOWN[0] };
}

/**
 * @param {number} t
 * @param {number} a
 */
export const inLocks = (t, a) => [TOP[0] + DOWN[0] * t - DOWN[1] * a, TOP[1] + DOWN[1] * t + DOWN[0] * a];

/** @param {number} k */
export const poolLevel = (k) => CANAL - DROP * k;
/** @param {number} k */
export const coping = (k) => poolLevel(Math.max(0, k)) + FREEBOARD;
/** @param {number} k */
export const chamberWater = (k) => (k < 0 ? CANAL : k >= FULL.length ? RIVER : poolLevel(k) - DROP * FULL[k]);
/** @param {number} k */
export const gateAt = (k) => LOCKS.first + k * LOCKS.each;

/** @returns {{ ring: number[], level: number }[]} */
export function lockPools() {
  return Array.from({ length: LOCKS.count + 2 }, (_, i) => {
    const k = i - 1;
    const [from, to] = [k < 0 ? BASIN : gateAt(k), k < LOCKS.count ? gateAt(k + 1) : APPROACH + 9];
    const end = k < LOCKS.count ? MITRE : 0;
    const at = [
      inLocks(from, -LOCKS.half),
      inLocks(to, -LOCKS.half),
      inLocks(to - end, 0),
      inLocks(to, LOCKS.half),
      inLocks(from, LOCKS.half),
      inLocks(from - (k < 0 ? 0 : MITRE), 0),
    ];
    return { ring: at.flat(), level: chamberWater(k) };
  });
}

/** @param {number} t */
export function towpath(t) {
  const k = Math.floor((t - LOCKS.first) / LOCKS.each);
  if (k < 1) return coping(0);
  const lower = k >= LOCKS.count ? LEDGE : coping(k);
  const share = (t - gateAt(k) - LOCKS.landing) / LOCKS.stairs;
  return coping(k - 1) + (lower - coping(k - 1)) * Math.max(0, Math.min(1, share));
}

export const STORE = towpath((LOCKS.store.from + LOCKS.store.to) / 2);

/**
 * @param {number} t
 * @param {number} a
 * @param {number} natural
 */
export function lockGround(t, a, natural) {
  const side = Math.abs(a);
  if (side < LOCKS.half) return chamberWater(Math.floor((t - LOCKS.first) / LOCKS.each)) - 2;
  if (t > LAST + LOCKS.landing + LOCKS.stairs) return side < LOCKS.half + LOCKS.wall ? LEDGE : natural;
  if (side <= LOCKS.terrace) return towpath(t);
  const f = Math.min(1, (side - LOCKS.terrace) / (NATURAL - LOCKS.terrace));
  const slope = towpath(t) + (natural - towpath(t)) * f * f * (3 - 2 * f);
  const { from, to, back, thick, behind, retain } = LOCKS.store;
  if (a > 0 || a < behind) return slope;
  const past = Math.max(from - t, t - to);
  if (past < 0 && a > back) return STORE;
  return Math.min(slope, STORE + retain + Math.max(0, past - thick) * RISE);
}

/** @typedef {{ t: number, a: number, l: number, d: number, low: number, high: number }} Stone */

/**
 * @param {(t: number, a: number) => number} ground
 * @returns {Stone[]}
 */
export function yardWalls(ground) {
  const { from, to, back, thick, bench, behind, retain } = LOCKS.store;
  /** @type {Stone[]} */
  const walls = [];
  const deep = -back - LOCKS.terrace;
  const across = Math.ceil(deep / PIECE);
  for (const [face, way] of [
    [from, -1],
    [to, 1],
  ])
    for (let i = 0; i < across; i++) {
      const [a, d] = [-LOCKS.terrace - (deep * (i + 0.5)) / across, deep / across];
      const beside = [-0.5, 0, 0.5].map((u) => ground(face + way * (thick + 0.4), a + u * d));
      const [low, high] = [Math.min(...beside, STORE) - 1, Math.max(...beside, STORE) + 0.45];
      walls.push({ t: face + (way * thick) / 2, a, l: thick, d, low, high });
    }
  const long = to - from + thick * 2;
  const pieces = Math.ceil(long / PIECE);
  for (let i = 0; i < pieces; i++) {
    const [l, low] = [long / pieces, STORE - 1];
    walls.push({ t: from - thick + l * (i + 0.5), a: back - thick / 2, l, d: thick, low, high: STORE + retain + 0.3 });
  }
  for (let t = from - 9; t < to + 9; t += PIECE) {
    const spots = [0, 0.5, 1].map((u) => t + u * PIECE);
    const low = Math.min(...spots.map((u) => ground(u, bench + 0.2)));
    const high = Math.max(...spots.map((u) => ground(u, behind - 0.3)));
    if (high - low < 0.5) continue;
    const [l, d] = [PIECE, bench - behind];
    walls.push({ t: t + PIECE / 2, a: (bench + behind) / 2, l, d, low: low - 1, high: high + 0.8 });
  }
  return walls;
}

/**
 * @param {number} x
 * @param {number} z
 */
export function lockWater(x, z) {
  const { t, a } = alongLocks(x, z);
  if (Math.abs(a) > LOCKS.half || t < BASIN || t > APPROACH) return undefined;
  return chamberWater(Math.floor((t - LOCKS.first) / LOCKS.each));
}

/**
 * @param {number} x
 * @param {number} z
 */
export function pastRavine(x, z) {
  const { t, a } = alongLocks(x, z);
  return Math.max(Math.abs(a) - BESIDE, BASIN - t, t - APPROACH);
}

/**
 * @param {number} x
 * @param {number} z
 */
export function onStore(x, z) {
  const { t, a } = alongLocks(x, z);
  const { from, to, behind } = LOCKS.store;
  return t > from - 1.5 && t < to + 1.5 && a > behind - 1 && a < -LOCKS.terrace;
}

/**
 * @param {number} x
 * @param {number} z
 */
export function cutForStore(x, z) {
  const { t, a } = alongLocks(x, z);
  const { from, to, bench } = LOCKS.store;
  return t > from - 9 && t < to + 9 && a > bench && a < -LOCKS.terrace;
}

/** @param {import('./valley.js').Valley} valley */
export function greenRavine(valley) {
  const kinds = valley.kinds.slice();
  const [cliff, meadow] = ['cliff', 'meadow'].map((name) => valley.names.indexOf(name));
  eachVertex(valley, (x, z, at) => {
    if (kinds[at] === cliff && pastRavine(x, z) < GREEN) kinds[at] = meadow;
  });
  return kinds;
}

/**
 * @param {number} x
 * @param {number} z
 * @param {number} [margin]
 */
export function byLocks(x, z, margin = NATURAL) {
  const { t, a } = alongLocks(x, z);
  return t > BASIN && t < APPROACH && Math.abs(a) < margin;
}
