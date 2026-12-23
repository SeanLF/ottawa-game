/** @typedef {{ p: ArrayLike<number>, c: Float32Array, len: number }} Line */
/** @typedef {{ x: number, z: number, dx: number, dz: number }} Spot */
/** @typedef {number[][]} Polygon */

/**
 * @param {number} s
 * @returns {() => number}
 */
export function rng(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {number} length
 * @param {number} kind
 */
export const bridgeRise = (length, kind) => (kind === 3 ? 1.9 : kind === 2 ? 5.5 : Math.min(4.6, 1.4 + length * 0.035));

/**
 * @param {ArrayLike<number>} p
 * @returns {Line}
 */
export function lineOf(p) {
  const n = p.length / 2;
  const c = new Float32Array(n);
  for (let i = 1; i < n; i++) c[i] = c[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  return { p, c, len: c[n - 1] };
}

/**
 * @param {Line} line
 * @param {number} metresAlong
 * @param {Partial<Spot>} out
 * @returns {Spot}
 */
export function lineAt(line, metresAlong, out) {
  const { p, c, len } = line;
  const d = Math.max(0, Math.min(len - 0.01, metresAlong));
  let a = 0;
  let b = c.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (c[m] <= d) a = m;
    else b = m;
  }
  const t = (d - c[a]) / (c[b] - c[a] || 1);
  const x = p[a * 2];
  const z = p[a * 2 + 1];
  const dx = p[b * 2] - x;
  const dz = p[b * 2 + 1] - z;
  const step = Math.hypot(dx, dz) || 1;
  return Object.assign(out, { x: x + dx * t, z: z + dz * t, dx: dx / step, dz: dz / step });
}

/**
 * @param {number} x
 * @param {number} z
 * @param {number} ax
 * @param {number} az
 * @param {number} bx
 * @param {number} bz
 */
function toSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/**
 * @param {ArrayLike<number>} ring
 * @param {number} x
 * @param {number} z
 */
export function inRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const zi = ring[i + 1];
    const zj = ring[j + 1];
    if (zi > z !== zj > z && x < ((ring[j] - ring[i]) * (z - zi)) / (zj - zi) + ring[i]) inside = !inside;
  }
  return inside;
}

/**
 * @param {Polygon[]} polygons
 * @param {number} x
 * @param {number} z
 */
export const inPolygons = (polygons, x, z) =>
  polygons.some((rings) => rings.reduce((inside, ring) => inside !== inRing(ring, x, z), false));

/**
 * @param {ArrayLike<number>} ring
 * @param {number} x
 * @param {number} z
 */
export function toRing(ring, x, z) {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
    best = Math.min(best, toSegment(x, z, ring[j], ring[j + 1], ring[i], ring[i + 1]));
  return best;
}

/**
 * @param {Line} line
 * @param {number} x
 * @param {number} z
 */
export function toLine({ p, c }, x, z) {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < c.length; i++)
    best = Math.min(best, toSegment(x, z, p[i * 2 - 2], p[i * 2 - 1], p[i * 2], p[i * 2 + 1]));
  return best;
}

const GRID = 40;

/**
 * @param {{ p: ArrayLike<number>, half: number }[]} paths
 * @returns {(x: number, z: number) => boolean}
 */
export function onAnyPath(paths) {
  /** @type {Map<string, number[][]>} */
  const cells = new Map();
  for (const { p, half } of paths)
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
      for (let cx = Math.floor((Math.min(ax, bx) - half) / GRID); cx * GRID <= Math.max(ax, bx) + half; cx++)
        for (let cz = Math.floor((Math.min(az, bz) - half) / GRID); cz * GRID <= Math.max(az, bz) + half; cz++) {
          const key = `${cx},${cz}`;
          const cell = cells.get(key) ?? [];
          cell.push([ax, az, bx, bz, half]);
          cells.set(key, cell);
        }
    }
  return (x, z) =>
    (cells.get(`${Math.floor(x / GRID)},${Math.floor(z / GRID)}`) ?? []).some(
      ([ax, az, bx, bz, half]) => toSegment(x, z, ax, az, bx, bz) < half,
    );
}
