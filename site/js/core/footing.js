import { APPROACH, alongLocks, coping, gateAt, LOCKS } from './locks.js';

/** @typedef {Pick<import('./land.js').Land, 'heightAt'>} Heights */

export const STREET = 0.3;
const RIM = -0.02;
const MITRE = 1.75;
const PLANK = { half: 0.48, up: 0.22 };
const LEAF = Math.hypot(LOCKS.half, MITRE);
const REACH = 1;
const { abs, hypot, round } = Math;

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
 * @param {number} x
 * @param {number} z
 * @param {number} margin
 */
export function byChamber(x, z, margin) {
  const { t, a } = alongLocks(x, z);
  return abs(a) < LOCKS.half + margin && t > LOCKS.basin - margin && t < APPROACH + margin;
}

/**
 * @param {Heights} land
 * @param {number} x
 * @param {number} z
 */
export function footAt(land, x, z) {
  const height = plankAt(x, z) ?? land.heightAt(x, z);
  return height > RIM ? STREET : height;
}

/**
 * @param {Heights} land
 * @param {number} x
 * @param {number} z
 */
export function slopeAt(land, x, z) {
  const across = land.heightAt(x + REACH, z) - land.heightAt(x - REACH, z);
  const along = land.heightAt(x, z + REACH) - land.heightAt(x, z - REACH);
  return hypot(across, along) / (2 * REACH);
}
