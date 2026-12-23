/** @typedef {import('./valley.js').Valley} Valley */

const DRY = -0.02;

/**
 * @param {number[]} ring
 * @param {0 | 1} axis
 * @param {number} limit
 * @param {1 | -1} side
 */
function clip(ring, axis, limit, side) {
  const out = [];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [a, b] = [(ring[j + axis] - limit) * side, (ring[i + axis] - limit) * side];
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b);
      out.push(ring[j] + (ring[i] - ring[j]) * t, ring[j + 1] + (ring[i + 1] - ring[j + 1]) * t);
    }
    if (b >= 0) out.push(ring[i], ring[i + 1]);
  }
  return out;
}

/**
 * @param {Pick<Valley, 'heightAt'>} valley
 * @param {number[]} line
 */
export function above({ heightAt }, line) {
  /** @type {number[][]} */
  const runs = [[]];
  for (let i = 0; i < line.length; i += 2)
    if (heightAt(line[i], line[i + 1]) > DRY) runs[runs.length - 1].push(line[i], line[i + 1]);
    else runs.push([]);
  return runs.filter((r) => r.length > 2);
}

/**
 * @param {Pick<Valley, 'origin' | 'step' | 'heightAt'>} valley
 * @param {number[][]} rings
 * @returns {number[][][]}
 */
export function trim({ origin, step, heightAt }, rings) {
  const span = [0, 1].map((axis) => {
    const all = rings[0].filter((_, i) => i % 2 === axis).map((v) => (v - origin[axis]) / step);
    return [Math.floor(Math.min(...all)), Math.ceil(Math.max(...all))];
  });
  const [[left, right], [top, bottom]] = span;
  /**
   * @param {number} i
   * @param {number} j
   */
  const dry = (i, j) => heightAt(origin[0] + i * step, origin[1] + j * step) > DRY;
  let whole = true;
  const out = [];
  for (let j = top; j < bottom; j++) {
    /** @type {number[][]} */
    const runs = [];
    let from = left;
    for (let i = left; i <= right; i++) {
      if (i < right && dry(i, j) && dry(i + 1, j) && dry(i, j + 1) && dry(i + 1, j + 1)) continue;
      if (i < right) whole = false;
      if (i > from) runs.push([from, i]);
      from = i + 1;
    }
    if (!runs.length) continue;
    const z = origin[1] + j * step;
    const strips = rings.map((ring) => clip(clip(ring, 1, z, 1), 1, z + step, -1));
    for (const [a, b] of runs) {
      const pieces = strips.map((s) => clip(clip(s, 0, origin[0] + a * step, 1), 0, origin[0] + b * step, -1));
      if (pieces[0].length > 5) out.push(pieces.filter((p) => p.length > 5));
    }
  }
  return whole ? [rings] : out;
}
