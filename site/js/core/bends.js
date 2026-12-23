import { lineAt, lineOf } from './geom.js';

const STEP = 2;

/**
 * @param {ArrayLike<number>} p
 * @param {number} window
 * @returns {number[]}
 */
export function bent(p, window = 32) {
  const line = lineOf(p);
  const { c, len } = line;
  const n = c.length;
  const sums = new Float64Array(n * 2);
  for (let i = 1; i < n; i++)
    for (const k of [0, 1])
      sums[i * 2 + k] = sums[i * 2 - 2 + k] + ((p[i * 2 - 2 + k] + p[i * 2 + k]) / 2) * (c[i] - c[i - 1]);
  /** @param {number} d */
  const sum = (d) => {
    let i = 0;
    while (i < n - 2 && c[i + 1] <= d) i++;
    const { x, z } = lineAt(line, d, {});
    const t = d - c[i];
    return [sums[i * 2] + ((p[i * 2] + x) / 2) * t, sums[i * 2 + 1] + ((p[i * 2 + 1] + z) / 2) * t];
  };
  const marks = [0, len];
  for (let i = 1; i < n - 1; i++) {
    const [a, b] = [Math.max(0, c[i] - window / 2), Math.min(len, c[i] + window / 2)];
    const steps = Math.ceil((b - a) / STEP);
    for (let k = 0; k <= steps; k++) marks.push(a + ((b - a) * k) / steps);
  }
  marks.sort((a, b) => a - b);
  /** @type {number[]} */
  const out = [];
  let last = -1;
  for (const d of marks) {
    if (d - last < STEP / 2 && d < len) continue;
    if (len - d < STEP / 2 && d < len) continue;
    last = d;
    const half = Math.min(window / 2, d, len - d);
    if (half < 0.01) out.push(p[d ? n * 2 - 2 : 0], p[d ? n * 2 - 1 : 1]);
    else {
      const [from, to] = [d - half, Math.min(len - 0.011, d + half)];
      const [a, b] = [sum(from), sum(to)];
      out.push((b[0] - a[0]) / (to - from), (b[1] - a[1]) / (to - from));
    }
  }
  return out;
}
