/** @typedef {[surface: string, width: number, height: number]} Strip */
/** @typedef {{ id: string, width: [number, number], kmh: number, strips: Strip[] }} StreetKind */
/** @typedef {{ surface: string, from: number, to: number, height: number }} Band */
/**
 * @typedef {object} Streets
 * @property {number} n
 * @property {Float32Array} x0
 * @property {Float32Array} z0
 * @property {Float32Array} x1
 * @property {Float32Array} z1
 * @property {Uint8Array} kind
 * @property {Float32Array} width
 * @property {Float32Array} cut0
 * @property {Float32Array} cut1
 * @property {Uint16Array} name
 * @property {number[][]} cells
 * @property {number[]} origin
 */

const BYTES = 14;
const CELL = 1000;
const LONGEST = 400;
const STRETCH = new Set(['walk', 'terrace', 'setts']);

/**
 * @param {ArrayBuffer} buf
 * @param {number[]} origin
 * @param {number[][]} cells
 * @returns {Streets}
 */
export function decodeStreets(buf, origin, cells) {
  const view = new DataView(buf);
  const n = buf.byteLength / BYTES;
  const [ox, oz] = origin;
  const metres = () => new Float32Array(n);
  /** @type {Streets} */
  const s = {
    n,
    x0: metres(),
    z0: metres(),
    x1: metres(),
    z1: metres(),
    kind: new Uint8Array(n),
    width: metres(),
    cut0: metres(),
    cut1: metres(),
    name: new Uint16Array(n),
    cells,
    origin,
  };
  for (let i = 0; i < n; i++) {
    const o = i * BYTES;
    s.x0[i] = view.getUint16(o, true) / 2 + ox;
    s.z0[i] = view.getUint16(o + 2, true) / 2 + oz;
    s.x1[i] = view.getUint16(o + 4, true) / 2 + ox;
    s.z1[i] = view.getUint16(o + 6, true) / 2 + oz;
    s.kind[i] = view.getUint8(o + 8);
    s.width[i] = view.getUint8(o + 9) / 4;
    s.cut0[i] = view.getUint8(o + 10) / 4;
    s.cut1[i] = view.getUint8(o + 11) / 4;
    s.name[i] = view.getUint16(o + 12, true);
  }
  return s;
}

/**
 * @param {StreetKind} kind
 * @param {number} width
 * @returns {Band[]}
 */
export function bands(kind, width) {
  const total = kind.strips.reduce((sum, [, w]) => sum + w, 0);
  const soft = kind.strips.reduce((sum, [surface, w]) => sum + (STRETCH.has(surface) ? w : 0), 0);
  const spare = width - total;
  let at = -width / 2;
  return kind.strips.map(([surface, w, height]) => {
    const wide = STRETCH.has(surface) ? w + (spare * w) / soft : w;
    const from = at;
    at += wide;
    return { surface, from, to: at, height };
  });
}

/**
 * @param {Streets} streets
 * @param {number} x
 * @param {number} z
 * @param {number} r
 * @returns {number[]}
 */
export function streetsNear(streets, x, z, r) {
  const [ox, oz] = streets.origin;
  const reach = r + LONGEST / 2;
  const out = [];
  for (const [cell, from, n] of streets.cells) {
    const cx = Math.floor(cell / 64) * CELL + ox;
    const cz = (cell % 64) * CELL + oz;
    if (x < cx - reach || x > cx + CELL + reach || z < cz - reach || z > cz + CELL + reach) continue;
    for (let i = from; i < from + n; i++) {
      const dx = streets.x1[i] - streets.x0[i];
      const dz = streets.z1[i] - streets.z0[i];
      const t = ((x - streets.x0[i]) * dx + (z - streets.z0[i]) * dz) / (dx * dx + dz * dz || 1);
      const k = Math.max(0, Math.min(1, t));
      if (Math.hypot(x - streets.x0[i] - dx * k, z - streets.z0[i] - dz * k) < r) out.push(i);
    }
  }
  return out;
}
