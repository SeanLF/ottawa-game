/**
 * @typedef {object} Quality
 * @property {boolean} ultra
 * @property {boolean} chosen
 * @property {number} ratio
 * @property {number} density
 * @property {boolean} shadows
 */

const STEP = 0.2;
const FULL = { ultra: 1.35, plain: 1 };
const LATE = { ultra: 0.0245, plain: 0.034 };
const PATIENCE = 50;

/** @param {Quality} q */
export const isLate = (q, /** @type {number} */ seconds) => seconds > (q.ultra && !q.chosen ? LATE.ultra : LATE.plain);

/**
 * @param {Quality} q
 * @returns {Quality}
 */
export function giveUp(q) {
  if (q.ratio > 1.01) return { ...q, ratio: Math.max(1, q.ratio - STEP) };
  if (q.ultra && !q.chosen) return { ...q, ultra: false, density: FULL.plain };
  if (q.density > 0.5) return { ...q, density: q.density - 0.25 };
  if (q.shadows && !q.chosen) return { ...q, shadows: false };
  return q;
}

/**
 * @param {number} late
 * @param {boolean} now
 * @returns {{ late: number, act: boolean }}
 */
export function countLate(late, now) {
  const next = now ? late + 1 : Math.max(0, late - 0.5);
  return next > PATIENCE ? { late: 0, act: true } : { late: next, act: false };
}
