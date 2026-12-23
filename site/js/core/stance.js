import { within } from './spring.js';

/** @typedef {[number, number, number]} P3 */
/** @typedef {number[]} Key */

const COUNT = 17;
const STANDS = 0.957;
const REACH = 0.998;
const HIP_L = 0;
const [SPINE, NECK, HEAD, SHOULDER, ELBOW, WRIST, KNEE, ANKLE, TOE] = [2, 3, 4, 5, 7, 9, 11, 13, 15];
const { cos, hypot, max, min, sin, sqrt } = Math;

/** @type {Key[]} */
export const FROM_FRONT = [
  [0, 0.135, 1.49, 1.45, 1.1, 0.08, 0.6, 0.32, 0.16, -0.8, 0.19, -0.76, 1.4, 0],
  [0.38, 0.4, 1.1, 1, 0.25, 0.11, 0.57, 0.3, 0.1, -0.44, 0.12, -0.5, 0.9, 0],
  [0.66, 0.65, 0.55, 0.6, 0.1, 0.62, 0.4, 0.27, 0.08, 0.15, 0.12, -0.35, 0.3, 0],
  [0.88, 0.83, 0.2, 0.3, 0.08, 0.8, 0.2, 0.25, 0.08, 0.03, 0.08, -0.03, 0, 0],
  [1, 0.957, 0.035, 0.05, 0.05, 0.82, 0.03, 0.23, 0.08, 0, 0.08, 0, 0, 0],
];
/** @type {Key[]} */
export const FROM_BACK = [
  [0, 0.11, -1.5, -1.52, -1.4, 0.05, -0.08, 0.3, 0.08, 0.86, 0.08, 0.84, -1.2, 0],
  [0.2, 0.12, -1.15, -0.95, -0.55, 0.05, -0.26, 0.3, 0.08, 0.56, 0.08, 0.6, -0.35, 0],
  [0.4, 0.13, -0.3, -0.05, 0.1, 0.05, -0.2, 0.3, 0.08, 0.44, 0.08, 0.46, 0, 0],
  [0.62, 0.42, 0.75, 0.95, 0.6, 0.07, 0.42, 0.28, 0.08, 0.44, 0.08, 0.46, 0, 0.28],
  [0.82, 0.74, 0.42, 0.48, 0.25, 0.6, 0.5, 0.27, 0.08, 0.44, 0.08, 0.46, 0, 0.42],
  [1, 0.957, 0.035, 0.05, 0.05, 0.82, 0.48, 0.23, 0.08, 0.45, 0.08, 0.45, 0, 0.45],
];
/** @type {Record<'still' | 'run', Key[]>} */
export const LEAP = {
  still: [
    [0, 0.97, 0.05, 0.02, -0.1, 1.25, 0.34, 0.3, 0.1, 0.02, 0.1, -0.04, 0.6, 0],
    [0.45, 0.93, 0.12, 0.2, 0, 1.12, 0.32, 0.42, 0.3, 0.02, 0.34, -0.08, 0.5, 0],
    [0.85, 0.95, 0.06, 0.16, 0.08, 0.98, 0.28, 0.42, 0.1, 0.08, 0.12, 0.02, 0.2, 0],
    [1, 0.72, 0.42, 0.55, 0.05, 0.72, 0.38, 0.38, 0.08, 0.06, 0.08, 0, 0, -0.08],
  ],
  run: [
    [0, 0.98, 0.1, 0.12, -0.08, 1.12, 0.3, 0.26, 0.42, 0.32, 0.16, -0.46, 0.7, 0],
    [0.45, 0.94, 0.16, 0.22, 0, 1.05, 0.22, 0.34, 0.4, 0.42, 0.42, -0.46, 0.5, 0],
    [0.85, 0.96, 0.1, 0.16, 0.05, 1, 0.24, 0.34, 0.12, 0.4, 0.4, -0.3, 0.1, 0],
    [1, 0.82, 0.3, 0.36, 0, 0.92, 0.3, 0.3, 0.08, 0.26, 0.26, -0.3, 0.2, 0],
  ],
};

/** @param {number} t */
const smooth = (t) => t * t * (3 - 2 * t);

/**
 * @param {Key[]} keys
 * @param {number} at
 * @returns {Key}
 */
export function keyAt(keys, at) {
  let k = 0;
  while (k < keys.length - 2 && at > keys[k + 1][0]) k++;
  const [a, b] = [keys[k], keys[k + 1]];
  const t = smooth(within(0, 1, (at - a[0]) / (b[0] - a[0])));
  return a.map((v, i) => v + (b[i] - v) * t);
}

/**
 * @param {P3} root
 * @param {P3} target
 * @param {number} upper
 * @param {number} lower
 * @param {P3} pole
 * @returns {[P3, P3]}
 */
function limb(root, target, upper, lower, pole) {
  const to = target.map((v, k) => v - root[k]);
  const far = hypot(...to) || 1e-6;
  const d = min(far, (upper + lower) * REACH);
  const u = to.map((v) => v / far);
  const lean = within(-1, 1, (upper * upper + d * d - lower * lower) / (2 * upper * d));
  const off = sqrt(max(0, 1 - lean * lean)) * upper;
  const along = pole.reduce((n, v, k) => n + v * u[k], 0);
  const bend = pole.map((v, k) => v - u[k] * along);
  const size = hypot(...bend) || 1;
  const middle = root.map((v, k) => v + u[k] * lean * upper + (bend[k] / size) * off);
  const end = root.map((v, k) => v + u[k] * d);
  return /** @type {[P3, P3]} */ ([middle, end]);
}

/**
 * @param {ArrayLike<number>} bind
 * @param {Key} key
 * @param {{ x: number, y: number, z: number, yaw: number }} at
 * @param {Float64Array} [out]
 */
export function stance(bind, key, { x, y, z, yaw }, out = new Float64Array(COUNT * 3)) {
  const [, high, pitch, chest, head, handY, handZ, spread, leftY, leftZ, rightY, rightZ, foot, ahead = 0] = key;
  /**
   * @param {number} i
   * @returns {P3}
   */
  const rest = (i) => [bind[i * 3], bind[i * 3 + 1], bind[i * 3 + 2]];
  /**
   * @param {P3} a
   * @param {P3} b
   * @returns {P3}
   */
  const between = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  /**
   * @param {P3} from
   * @param {P3} by
   * @param {number} a
   * @returns {P3}
   */
  const lean = (from, by, a) => [
    from[0] + by[0],
    from[1] + by[1] * cos(a) - by[2] * sin(a),
    from[2] + by[1] * sin(a) + by[2] * cos(a),
  ];
  const [left, right] = [rest(HIP_L), rest(HIP_L + 1)];
  /** @type {P3} */
  const hips = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2];
  const size = hips[1] / STANDS;
  /** @type {P3} */
  const middle = [0, high * size, ahead * size];
  /** @type {P3[]} */
  const p = [];
  p[SPINE] = lean(middle, between(hips, rest(SPINE)), pitch);
  p[NECK] = lean(p[SPINE], between(rest(SPINE), rest(NECK)), chest);
  p[HEAD] = lean(p[NECK], between(rest(NECK), rest(HEAD)), head);
  for (const s of [0, 1]) {
    const out = s ? -1 : 1;
    p[HIP_L + s] = lean(middle, between(hips, rest(HIP_L + s)), pitch);
    p[SHOULDER + s] = lean(p[SPINE], between(rest(SPINE), rest(SHOULDER + s)), chest);
    /**
     * @param {number} i
     * @param {number} j
     */
    const long = (i, j) => hypot(...between(rest(i + s), rest(j + s)));
    const [ay, az] = s ? [rightY, rightZ] : [leftY, leftZ];
    const lift = max(ay, 0.08 + 0.13 * sin(max(0, foot))) * size;
    [p[KNEE + s], p[ANKLE + s]] = limb(
      p[HIP_L + s],
      [out * 0.09 * size, lift, az * size],
      long(HIP_L, KNEE),
      long(KNEE, ANKLE),
      [out * 0.45 * max(0, sin(pitch)) + out * 0.12, 0.5 * cos(pitch), max(0.25, cos(pitch))],
    );
    [p[ELBOW + s], p[WRIST + s]] = limb(
      p[SHOULDER + s],
      [out * spread * size, handY * size, handZ * size],
      long(SHOULDER, ELBOW),
      long(ELBOW, WRIST),
      [out * 0.9, 0.25, -0.5],
    );
    p[TOE + s] = lean(p[ANKLE + s], between(rest(ANKLE + s), rest(TOE + s)), foot);
    p[TOE + s][1] = max(p[TOE + s][1], 0.02);
  }
  for (let i = 0; i < COUNT; i++) {
    out[i * 3] = x + p[i][0] * cos(yaw) + p[i][2] * sin(yaw);
    out[i * 3 + 1] = y + p[i][1];
    out[i * 3 + 2] = z - p[i][0] * sin(yaw) + p[i][2] * cos(yaw);
  }
  return out;
}

/**
 * @param {ArrayLike<number>} from
 * @param {Float64Array} to
 * @param {number} share
 */
export function blend(from, to, share) {
  const t = smooth(within(0, 1, share));
  for (let i = 0; i < to.length; i++) to[i] = from[i] + (to[i] - from[i]) * t;
  return to;
}
