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

export const LOCKS = {
  ...{ count: FULL.length, first: 14, each: 38, half: 5, wall: 2.2, terrace: 14 },
  ...{ x: TOP[0], z: TOP[1], turn: Math.atan2(-DOWN[1], DOWN[0]), basin: BASIN, landing: 2.6, stairs: 6 },
  store: { from: 181, to: 214, back: -33 },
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
    const at = [
      inLocks(from, -LOCKS.half),
      inLocks(to, -LOCKS.half),
      inLocks(to, LOCKS.half),
      inLocks(from, LOCKS.half),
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
  const { from, to, back } = LOCKS.store;
  if (t > from && t < to && a < 0 && a > back) return towpath((from + to) / 2);
  const f = Math.min(1, (side - LOCKS.terrace) / (NATURAL - LOCKS.terrace));
  return towpath(t) + (natural - towpath(t)) * f * f * (3 - 2 * f);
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
 * @param {number} [margin]
 */
export function byLocks(x, z, margin = NATURAL) {
  const { t, a } = alongLocks(x, z);
  return t > BASIN && t < APPROACH && Math.abs(a) < margin;
}
