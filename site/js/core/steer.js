/** @typedef {{ x: number, z: number, vx: number, vz: number, r: number }} Mover */
/** @typedef {(x: number, z: number, r: number) => boolean} Blocked */

const WALKS = [0, -0.35, 0.35, -0.75, 0.75, -1.25, 1.25, -1.9, 1.9];
const RIDES = [0, -0.16, 0.16, -0.36, 0.36, -0.65, 0.65];
const PACES = [1, 0.5];
const SOON = 2.2;
const ROOM = 0.14;
const STAY = 2.6;
const { abs, atan2, cos, hypot, sin, sqrt } = Math;

/**
 * @param {number} px
 * @param {number} pz
 * @param {number} rx
 * @param {number} rz
 * @param {number} r
 */
export function meets(px, pz, rx, rz, r) {
  const c = px * px + pz * pz - r * r;
  const b = px * rx + pz * rz;
  if (b <= 0) return Infinity;
  if (c < 0) return 0;
  const a = rx * rx + rz * rz;
  const root = b * b - a * c;
  return root < 0 ? Infinity : (b - sqrt(root)) / a;
}

/**
 * @param {Mover} me
 * @param {{ vx: number, vz: number }} want
 * @param {Mover[]} others
 * @param {Blocked} blocked
 * @param {boolean} [rides]
 */
export function steer(me, want, others, blocked, rides = false) {
  const speed = hypot(want.vx, want.vz);
  const best = { vx: 0, vz: 0, turned: 0 };
  if (speed < 0.05) return best;
  const heading = atan2(want.vx, want.vz);
  let least = STAY;
  for (const angle of rides ? RIDES : WALKS)
    for (const pace of PACES) {
      const vx = sin(heading + angle) * speed * pace;
      const vz = cos(heading + angle) * speed * pace;
      let cost = abs(angle) * (rides ? 1.6 : 0.8) + (1 - pace) * 0.9 + (angle > 0 ? 0.08 : 0);
      cost += (hypot(vx - me.vx, vz - me.vz) / speed) * 0.2;
      if (cost >= least) continue;
      if (blocked(me.x + vx * 0.45, me.z + vz * 0.45, me.r)) cost += 5;
      else if (blocked(me.x + vx, me.z + vz, me.r)) cost += 1.8;
      for (const o of others) {
        if (cost >= least) break;
        const t = meets(o.x - me.x, o.z - me.z, vx - o.vx, vz - o.vz, me.r + o.r + ROOM);
        if (t < SOON) cost += (1 - t / SOON) * 2.6;
      }
      if (cost >= least) continue;
      least = cost;
      best.vx = vx;
      best.vz = vz;
      best.turned = angle;
    }
  return best;
}

/**
 * @template {{ x: number, z: number }} T
 * @param {number} [cell]
 */
export function makeGrid(cell = 3) {
  /** @type {Map<number, T[]>} */
  const cells = new Map();
  const key = (/** @type {number} */ i, /** @type {number} */ j) => i * 65536 + j;
  return {
    clear: () => cells.clear(),
    /** @param {T} t */
    add(t) {
      const at = key(Math.floor(t.x / cell), Math.floor(t.z / cell));
      const list = cells.get(at);
      if (list) list.push(t);
      else cells.set(at, [t]);
    },
    /**
     * @param {number} x
     * @param {number} z
     * @param {number} r
     */
    near(x, z, r) {
      /** @type {T[]} */
      const out = [];
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
        for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++)
          for (const t of cells.get(key(i, j)) ?? []) if (hypot(t.x - x, t.z - z) <= r) out.push(t);
      return out;
    },
  };
}
