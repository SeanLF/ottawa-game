import { APPROACH, alongLocks, coping, gateAt, inLocks, LOCKS, MITRE, towpath, yardWalls } from './locks.js';
import { box } from './space.js';

/** @typedef {Pick<import('./land.js').Land, 'heightAt'>} Heights */

export const STREET = 0.3;
export const FLAT = -0.02;
const PLANK = { half: 0.48, up: 0.22 };
const MOUTH = { wide: 2.35, top: -21.46 };
const LEAF = Math.hypot(LOCKS.half, MITRE);
const REACH = 1;
const WINCH = 0.97;
const { abs, floor, hypot, max, round } = Math;

/**
 * @param {number} x
 * @param {number} z
 */
export function plankAt(x, z) {
  const { t, a } = alongLocks(x, z);
  const side = abs(a);
  const k = round((t - LOCKS.first) / LOCKS.each);
  if (side > LOCKS.half || k < 0 || k > LOCKS.count) return undefined;
  const off = (abs(t - gateAt(k) + MITRE * (1 - side / LOCKS.half)) * LOCKS.half) / LEAF;
  return off < PLANK.half ? coping(k - 1) + PLANK.up : undefined;
}

/**
 * @param {Heights} rim
 * @param {number} x
 * @param {number} z
 */
export function lowAt(rim, x, z) {
  const { t, a } = alongLocks(x, z);
  const side = abs(a);
  const ground = rim.heightAt(x, z);
  if (side > LOCKS.half + MOUTH.wide || t < LOCKS.basin || t > APPROACH) return ground;
  if (side < LOCKS.half) return plankAt(x, z) ?? ground;
  const k = floor((t - LOCKS.first - LOCKS.landing) / LOCKS.each);
  if (k === LOCKS.count) return side < LOCKS.cheek ? MOUTH.top : max(MOUTH.top, ground);
  return side < LOCKS.cheek ? coping(max(0, k)) : ground;
}

/**
 * @param {number} x
 * @param {number} z
 * @param {number} margin
 */
export function byChamber(x, z, margin) {
  const { t, a } = alongLocks(x, z);
  return abs(a) < LOCKS.half + margin && t > LOCKS.basin - margin && t < APPROACH + margin;
}

/**
 * @param {Heights} rim
 * @param {number} x
 * @param {number} z
 */
export function slopeAt(rim, x, z) {
  const across = rim.heightAt(x + REACH, z) - rim.heightAt(x - REACH, z);
  const along = rim.heightAt(x, z + REACH) - rim.heightAt(x, z - REACH);
  return hypot(across, along) / (2 * REACH);
}

/**
 * @param {Heights} rim
 */
export function lockStones(rim) {
  const { basin, half, parapet, count } = LOCKS;
  /**
   * @param {number} t
   * @param {number} a
   */
  const ground = (t, a) => {
    const [x, z] = inLocks(t, a);
    return rim.heightAt(x, z);
  };
  const winches = Array.from({ length: count + 1 }, (_, k) => gateAt(k)).flatMap((at) =>
    [at - 4.6, at + 1.2].flatMap((t) =>
      [-1, 1].map((side) => {
        const low = towpath(t);
        return { t, a: side * (half + 1.3), l: 0.5, d: 1.1, low, high: low + WINCH };
      }),
    ),
  );
  const front = { t: basin, a: 0, l: parapet.thick, d: (half + parapet.side) * 2, low: -4, high: parapet.top };
  return [front, ...yardWalls(ground), ...winches].map(({ t, a, l, d, low, high }) => {
    const [x, z] = inLocks(t, a);
    return { ...box(x, z, LOCKS.turn, l, d, high, low), kind: 'wall' };
  });
}
