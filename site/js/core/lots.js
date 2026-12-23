const BYTES = 14;

/**
 * @typedef {object} Lots
 * @property {number} n
 * @property {Float32Array} x
 * @property {Float32Array} z
 * @property {Float32Array} l
 * @property {Float32Array} d
 * @property {Float32Array} sin
 * @property {Float32Array} cos
 * @property {Uint8Array} floors
 * @property {Uint8Array} fabric
 * @property {Uint8Array} use
 * @property {Uint8Array} front
 * @property {Uint8Array} seed
 * @property {Uint16Array} block
 * @property {Uint8Array} [trade]
 * @property {number[][]} cells
 * @property {number[]} origin
 */

/**
 * @param {ArrayBuffer} buf
 * @param {number[]} origin
 * @param {number[][]} cells
 * @returns {Lots}
 */
export function decodeLots(buf, origin, cells) {
  const v = new DataView(buf);
  const n = buf.byteLength / BYTES;
  const lots = {
    n,
    x: new Float32Array(n),
    z: new Float32Array(n),
    l: new Float32Array(n),
    d: new Float32Array(n),
    sin: new Float32Array(n),
    cos: new Float32Array(n),
    floors: new Uint8Array(n),
    fabric: new Uint8Array(n),
    use: new Uint8Array(n),
    front: new Uint8Array(n),
    seed: new Uint8Array(n),
    block: new Uint16Array(n),
    cells,
    origin,
  };
  for (let i = 0; i < n; i++) {
    const o = i * BYTES;
    const a = (v.getUint16(o + 6, true) / 65535) * Math.PI * 2;
    lots.x[i] = v.getUint16(o, true) / 2 + origin[0];
    lots.z[i] = v.getUint16(o + 2, true) / 2 + origin[1];
    lots.l[i] = v.getUint8(o + 4) / 4;
    lots.d[i] = v.getUint8(o + 5) / 4;
    lots.sin[i] = Math.sin(a);
    lots.cos[i] = Math.cos(a);
    lots.floors[i] = v.getUint8(o + 8);
    lots.fabric[i] = v.getUint8(o + 9);
    lots.use[i] = v.getUint8(o + 10) & 15;
    lots.front[i] = v.getUint8(o + 10) & 240;
    lots.seed[i] = v.getUint8(o + 11);
    lots.block[i] = v.getUint16(o + 12, true);
  }
  return lots;
}

/**
 * @param {Lots} lots
 * @param {(i: number) => boolean} stays
 * @returns {Lots}
 */
export function keepLots(lots, stays) {
  const kept = Array.from({ length: lots.n }, (_, i) => i).filter(stays);
  let from = 0;
  const cells = lots.cells.map(([key, first, n]) => {
    const start = from;
    while (from < kept.length && kept[from] < first + n) from++;
    return [key, start, from - start];
  });
  /** @param {any} list */
  const pick = (list) => list.constructor.from(kept, (/** @type {number} */ i) => list[i]);
  const rows = Object.entries(lots).map(([name, list]) => [name, ArrayBuffer.isView(list) ? pick(list) : list]);
  return { ...Object.fromEntries(rows), n: kept.length, cells: cells.filter(([, , n]) => n) };
}

/**
 * @param {Lots} lots
 * @param {number} x
 * @param {number} z
 * @param {number} r
 * @returns {number[]}
 */
export function lotsNear(lots, x, z, r) {
  const [ox, oz] = lots.origin;
  const out = [];
  for (const [key, from, n] of lots.cells) {
    const cx = Math.floor(key / 64) * 1000 + ox;
    const cz = (key % 64) * 1000 + oz;
    if (x + r < cx || x - r > cx + 1000 || z + r < cz || z - r > cz + 1000) continue;
    for (let i = from; i < from + n; i++) if (Math.abs(lots.x[i] - x) < r && Math.abs(lots.z[i] - z) < r) out.push(i);
  }
  return out;
}

/**
 * @param {number} i
 * @param {number} salt
 */
export function chance(i, salt) {
  let t = Math.imul(i ^ (salt * 0x9e3779b1), 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

/**
 * @template {string} K
 * @param {Partial<Record<K, number>>} weights
 * @param {number} u
 * @returns {K}
 */
export function choose(weights, u) {
  const all = /** @type {[K, number][]} */ (Object.entries(weights));
  let left = u * all.reduce((sum, [, w]) => sum + w, 0);
  for (const [name, w] of all) {
    left -= w;
    if (left < 0) return name;
  }
  return all[all.length - 1][0];
}
