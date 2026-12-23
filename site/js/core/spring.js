/** @typedef {{ x: number, v: number }} Spring */

/**
 * @param {number} x
 * @returns {Spring}
 */
export const makeSpring = (x) => ({ x, v: 0 });

/**
 * @param {Spring} s
 * @param {number} to
 * @param {number} speed
 * @param {number} dt
 */
export function pull(s, to, speed, dt) {
  const off = s.x - to;
  const k = (s.v + speed * off) * dt;
  const left = Math.exp(-speed * dt);
  s.x = to + (off + k) * left;
  s.v = (s.v - speed * k) * left;
  return s.x;
}

/**
 * @param {Spring} s
 * @param {number} x
 */
export function put(s, x) {
  s.x = x;
  s.v = 0;
}

/** @param {number} a */
export const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * @param {number} rate
 * @param {number} dt
 */
export const toward = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * @param {number} low
 * @param {number} high
 * @param {number} v
 */
export const within = (low, high, v) => Math.max(low, Math.min(high, v));
