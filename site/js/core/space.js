/**
 * @typedef {object} Thing
 * @property {number} x
 * @property {number} z
 * @property {number} r
 * @property {number} low
 * @property {number} high
 * @property {boolean} [thin]
 * @property {number} [l]
 * @property {number} [d]
 * @property {number} [sin]
 * @property {number} [cos]
 * @property {string} [kind]
 * @property {number} [base]
 */

const TALL = 2;
const WIDE = 8192;

/**
 * @param {number} x
 * @param {number} z
 * @param {number} r
 * @param {number} [high]
 * @param {number} [low]
 * @returns {Thing}
 */
export const round = (x, z, r, high = TALL, low = 0) => ({ x, z, r, low, high });

/**
 * @param {number} x
 * @param {number} z
 * @param {number} yaw
 * @param {number} long
 * @param {number} deep
 * @param {number} [high]
 * @param {number} [low]
 * @returns {Thing}
 */
export const box = (x, z, yaw, long, deep, high = TALL, low = 0) => ({
  ...{ x, z, r: Math.hypot(long, deep) / 2, low, high },
  ...{ l: long / 2, d: deep / 2, sin: -Math.sin(yaw), cos: Math.cos(yaw) },
});

/**
 * @param {Thing} t
 * @param {number} x
 * @param {number} z
 * @param {boolean} [square]
 */
export function gap(t, x, z, square = false) {
  const dx = x - t.x;
  const dz = z - t.z;
  if (t.l === undefined || t.d === undefined) return Math.hypot(dx, dz) - t.r;
  const { sin = 0, cos = 1 } = t;
  const a = Math.abs(dx * cos + dz * sin) - t.l;
  const b = Math.abs(dz * cos - dx * sin) - t.d;
  return a > 0 && b > 0 && !square ? Math.hypot(a, b) : Math.max(a, b);
}

/**
 * @param {Thing} t
 * @param {Thing} o
 */
function apart(t, o) {
  if (o.l === undefined) return gap(t, o.x, o.z) - o.r;
  if (t.l === undefined) return gap(o, t.x, t.z) - t.r;
  let most = -Infinity;
  for (const [a, b] of [
    [t, o],
    [o, t],
  ]) {
    const { sin = 0, cos = 1, l = 0, d = 0 } = a;
    const { sin: s2 = 0, cos: c2 = 1, l: l2 = 0, d: d2 = 0 } = b;
    for (const [ux, uz, half] of [
      [cos, sin, l],
      [-sin, cos, d],
    ]) {
      const middle = Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz);
      const reach = Math.abs(c2 * ux + s2 * uz) * l2 + Math.abs(c2 * uz - s2 * ux) * d2;
      most = Math.max(most, middle - half - reach);
    }
  }
  return most;
}

/**
 * @param {Thing} t
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} dx
 * @param {number} dy
 * @param {number} dz
 * @param {number} r
 */
function enters(t, x, y, z, dx, dy, dz, r) {
  const fat = Math.max(0, Math.min(r, gap(t, x, z, true) - 0.02));
  let from = 0;
  let to = Infinity;
  /**
   * @param {number} at
   * @param {number} by
   * @param {number} low
   * @param {number} high
   */
  const slab = (at, by, low, high) => {
    if (Math.abs(by) < 1e-9) {
      if (at < low || at > high) to = -1;
      return;
    }
    const a = (low - at) / by;
    const b = (high - at) / by;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  };
  const px = x - t.x;
  const pz = z - t.z;
  const { base = 0 } = t;
  slab(y, dy, base + t.low - r, base + t.high + r);
  if (t.l !== undefined && t.d !== undefined) {
    const { sin = 0, cos = 1 } = t;
    slab(px * cos + pz * sin, dx * cos + dz * sin, -t.l - fat, t.l + fat);
    slab(pz * cos - px * sin, dz * cos - dx * sin, -t.d - fat, t.d + fat);
    return to >= from ? from : Infinity;
  }
  const a = dx * dx + dz * dz;
  const reach = t.r + fat;
  const c = px * px + pz * pz - reach * reach;
  if (a < 1e-12) return c < 0 && to >= from ? from : Infinity;
  const b = px * dx + pz * dz;
  const root = b * b - a * c;
  if (root < 0) return Infinity;
  from = Math.max(from, (-b - Math.sqrt(root)) / a);
  to = Math.min(to, (-b + Math.sqrt(root)) / a);
  return to >= from ? from : Infinity;
}

/**
 * @param {number} [cell]
 * @param {(x: number, z: number) => number} [ground]
 */
export function makeSpace(cell = 8, ground) {
  /** @type {Map<number, Thing[]>} */
  const cells = new Map();
  /** @type {Set<Thing>} */
  const met = new Set();
  let count = 0;

  /**
   * @param {number} x
   * @param {number} z
   * @param {number} r
   * @param {(t: Thing) => boolean | undefined} visit
   */
  function near(x, z, r, visit) {
    met.clear();
    const [i0, i1] = [Math.floor((x - r) / cell), Math.floor((x + r) / cell)];
    const [j0, j1] = [Math.floor((z - r) / cell), Math.floor((z + r) / cell)];
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (const t of cells.get(i * WIDE + j) ?? []) {
          if (met.has(t)) continue;
          met.add(t);
          if (visit(t)) return true;
        }
    return false;
  }
  const space = {
    /** @param {Thing} t */
    add(t) {
      count++;
      if (ground) t.base = ground(t.x, t.z);
      for (let i = Math.floor((t.x - t.r) / cell); i <= Math.floor((t.x + t.r) / cell); i++)
        for (let j = Math.floor((t.z - t.r) / cell); j <= Math.floor((t.z + t.r) / cell); j++) {
          const key = i * WIDE + j;
          const list = cells.get(key);
          if (list) list.push(t);
          else cells.set(key, [t]);
        }
      return t;
    },
    near,
    /**
     * @param {number} x
     * @param {number} z
     * @param {number} r
     * @param {number} [low]
     * @param {number} [high]
     */
    occupied: (x, z, r, low = 0.1, high = TALL) =>
      near(x, z, r, (t) => t.low < high && t.high > low && gap(t, x, z) < r),
    /**
     * @param {Thing[]} things
     * @param {number} [margin]
     */
    free: (things, margin = 0.1) =>
      !things.some((o) =>
        near(o.x, o.z, o.r + margin, (t) => t.low < o.high && t.high > o.low && apart(t, o) < margin),
      ),
    /**
     * @param {Thing[]} things
     * @param {number} [margin]
     */
    claim(things, margin) {
      if (!space.free(things, margin)) return false;
      for (const t of things) space.add(t);
      return true;
    },
    /**
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} dx
     * @param {number} dy
     * @param {number} dz
     * @param {number} far
     * @param {number} r
     * @param {number} [over]
     */
    cast(x, y, z, dx, dy, dz, far, r, over = Infinity) {
      const free = { wall: far, thin: far };
      near(x + (dx * far) / 2, z + (dz * far) / 2, far / 2 + r, (t) => {
        if (t.low >= over) return false;
        const at = enters(t, x, y, z, dx, dy, dz, r);
        const key = t.thin ? 'thin' : 'wall';
        if (at < free[key]) free[key] = at;
        return false;
      });
      return free;
    },
    clear() {
      cells.clear();
      count = 0;
    },
    get count() {
      return count;
    },
  };
  return space;
}
