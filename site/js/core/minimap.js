/** @typedef {[name: string, x: number, z: number, ...rest: unknown[]]} Place */

const CELL = 500;
const SPILL = 150;
const PACE = 450;
const WIDEST = 690;
const CYCLING = 7.5;
const STICKY = 80;
const WORDS = ['ahead', 'ahead right', 'right', 'back right', 'behind', 'back left', 'left', 'ahead left'];

/**
 * @param {number} n
 * @param {(i: number) => [number, number]} at
 */
export function gridIndex(n, at) {
  /** @type {Map<string, number[]>} */
  const cells = new Map();
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i);
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    const cell = cells.get(key);
    if (cell) cell.push(i);
    else cells.set(key, [i]);
  }
  return cells;
}

/**
 * @param {number} x
 * @param {number} z
 * @param {number} radius
 */
export function cellsNear(x, z, radius) {
  const reach = radius + SPILL;
  const keys = [];
  for (let i = Math.floor((x - reach) / CELL); i * CELL <= x + reach; i++)
    for (let j = Math.floor((z - reach) / CELL); j * CELL <= z + reach; j++) {
      const dx = Math.max(i * CELL - x, 0, x - (i + 1) * CELL);
      const dz = Math.max(j * CELL - z, 0, z - (j + 1) * CELL);
      if (Math.hypot(dx, dz) <= reach) keys.push(`${i},${j}`);
    }
  return keys;
}

/** @param {number} speed */
export const viewRadius = (speed) => Math.min(WIDEST, PACE + Math.max(0, speed - CYCLING) * 40);

/**
 * @param {number} dx
 * @param {number} dz
 * @param {number} yaw
 */
export function direction(dx, dz, yaw) {
  const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const right = dz * Math.sin(yaw) - dx * Math.cos(yaw);
  return WORDS[(Math.round(Math.atan2(right, ahead) / (Math.PI / 4)) + 8) % 8];
}

/** @param {number} metres */
export function distanceText(metres) {
  const near = Math.round(metres / 10) * 10;
  if (near < 1000) return `${near} m`;
  return `${near < 10000 ? Math.round(near / 100) / 10 : Math.round(near / 1000)} km`;
}

/**
 * @template {Place} P
 * @param {P[]} places
 * @param {number} x
 * @param {number} z
 * @returns {P | null}
 */
export function nearestStation(places, x, z) {
  let best = null;
  let near = Number.POSITIVE_INFINITY;
  for (const p of places) {
    const d = Math.hypot(p[1] - x, p[2] - z);
    if (d >= near) continue;
    near = d;
    best = p;
  }
  return best;
}

/**
 * @param {Place[]} hubs
 * @param {number} x
 * @param {number} z
 * @param {number} yaw
 */
export function stationLine(hubs, x, z, yaw) {
  const hub = nearestStation(hubs, x, z);
  if (!hub) return null;
  const [name, hx, hz] = hub;
  const metres = Math.hypot(hx - x, hz - z);
  const where = metres < 20 ? 'here' : `${distanceText(metres)} ${direction(hx - x, hz - z, yaw)}`;
  return { name, where };
}

/**
 * @param {Place[]} places
 * @param {number} x
 * @param {number} z
 * @param {string | null} previous
 */
export function placeAt(places, x, z, previous) {
  const next = nearestStation(places, x, z);
  if (!next) return null;
  const last = places.find((p) => p[0] === previous);
  if (!last) return next[0];
  const gain = Math.hypot(last[1] - x, last[2] - z) - Math.hypot(next[1] - x, next[2] - z);
  return gain > STICKY ? next[0] : last[0];
}

/**
 * @param {number} dx
 * @param {number} dz
 * @param {number} yaw
 * @param {number} perMetre
 * @param {number} rim
 */
export function onRim(dx, dz, yaw, perMetre, rim) {
  const turn = yaw - Math.PI;
  const x = (dx * Math.cos(turn) - dz * Math.sin(turn)) * perMetre;
  const y = (dx * Math.sin(turn) + dz * Math.cos(turn)) * perMetre;
  const far = Math.hypot(x, y);
  const off = far > rim;
  const k = off ? rim / far : 1;
  return { x: x * k, y: y * k, off };
}
