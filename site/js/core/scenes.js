/** @typedef {'midday' | 'golden' | 'twilight' | 'midnight'} Hour */
/** @typedef {'sit' | 'idle' | 'talk' | 'phone' | 'hold'} Pose */
/** @typedef {'cafe' | 'bench' | 'stall' | 'table' | 'stage' | 'stop'} Kind */
/** @typedef {[x: number, z: number, yaw: number, ...rest: unknown[]]} Spot */
/**
 * @typedef {object} Slot
 * @property {number} x
 * @property {number} z
 * @property {number} yaw
 * @property {number} y
 * @property {Pose[]} poses
 * @property {number} outX
 * @property {number} outZ
 * @property {boolean} seat
 * @property {string} role
 * @property {string | null} who
 */
/**
 * @typedef {object} Scene
 * @property {string} id
 * @property {Kind} kind
 * @property {number} x
 * @property {number} z
 * @property {number} yaw
 * @property {Slot[]} slots
 */

const HOURS = ['midday', 'golden', 'twilight', 'midnight'];
/** @type {Record<Kind | 'street', number[]>} */
const TAKEN = {
  cafe: [0.42, 0.56, 0.5, 0.18],
  bench: [0.4, 0.42, 0.25, 0.08],
  stall: [0.8, 0.75, 0.3, 0],
  table: [0.7, 0.8, 0.6, 0.2],
  stage: [0.85, 0.9, 0.6, 0],
  stop: [0.6, 0.7, 0.5, 0.25],
  street: [0.8, 0.85, 0.65, 0.3],
};
/** @type {Record<Kind | 'street', number>} */
const COLD = { cafe: 0.12, bench: 0.16, stall: 0.9, table: 0.3, stage: 0.6, stop: 1, street: 0.85 };
/** @type {Record<Kind, [low: number, high: number]>} */
const STAYS = {
  cafe: [70, 260],
  bench: [40, 160],
  stall: [7, 15],
  table: [40, 140],
  stage: [18, 80],
  stop: [30, 90],
};

const { atan2, cos, floor, hypot, PI, sin } = Math;

/**
 * @param {Kind | 'street'} kind
 * @param {Hour} hour
 * @param {boolean} winter
 */
export const taken = (kind, hour, winter) => TAKEN[kind][HOURS.indexOf(hour)] * (winter ? COLD[kind] : 1);

/**
 * @param {Kind} kind
 * @param {number} chance
 */
export const stays = (kind, chance) => STAYS[kind][0] + (STAYS[kind][1] - STAYS[kind][0]) * chance;

/**
 * @param {Spot} spot
 * @param {number} lx
 * @param {number} lz
 * @returns {[number, number]}
 */
const from = ([x, z, yaw], lx, lz) => [x + lx * cos(yaw) + lz * sin(yaw), z - lx * sin(yaw) + lz * cos(yaw)];

/**
 * @param {Spot} spot
 * @param {[number, number]} at
 * @param {[number, number]} out
 * @param {Partial<Slot>} more
 * @returns {Slot}
 */
function slot(spot, at, out, more) {
  const [x, z] = from(spot, ...at);
  const [outX, outZ] = from(spot, ...out);
  return { x, z, yaw: spot[2], y: 0, poses: ['idle'], outX, outZ, seat: false, role: '', who: null, ...more };
}

const SEAT = 0.46;
/** @type {Record<Kind, (spot: Spot, base: number, random: () => number) => Slot[]>} */
const LAID = {
  cafe: (spot, base) =>
    [1, -1].map((s) =>
      slot(spot, [0.78 * s, 0], [1.35 * s, 0.55], {
        ...{ y: base + SEAT, seat: true, poses: ['sit'] },
        yaw: atan2(-s * cos(spot[2]), s * sin(spot[2])),
      }),
    ),
  bench: (spot, base) =>
    [-0.52, 0.52, 0].map((lx) =>
      slot(spot, [lx, 0.04], [lx, 0.85], { y: base + SEAT + 0.04, seat: true, poses: ['sit'] }),
    ),
  stall: (spot, _, random) => {
    const bend = (random() - 0.5) * 0.5;
    const deep = Number(spot[4] ?? 0.55);
    const line = [0, 1, 2, 3, 4].map((k) => {
      const at = /** @type {[number, number]} */ ([0.3 + bend * k, deep + 0.5 + k * 0.72]);
      return slot(spot, at, [at[0] + 0.9, at[1]], {
        ...{ role: 'queue', poses: k ? ['idle', 'phone', 'idle'] : ['idle'] },
        yaw: spot[2] + PI,
      });
    });
    return [slot(spot, [0, -deep - 0.42], [0, -deep - 0.9], { role: 'keeper', poses: ['idle', 'talk'] }), ...line];
  },
  table: (spot, _, random) => {
    const many = 2 + floor(random() * 3);
    const start = random() * 2 * PI;
    return Array.from({ length: many }, (_, k) => {
      const a = start + (k / many) * 2 * PI + (random() - 0.5) * 0.5;
      const at = /** @type {[number, number]} */ ([sin(a) * 1.16, cos(a) * 1.16]);
      return slot(spot, at, [sin(a) * 1.9, cos(a) * 1.9], {
        ...{ role: 'talk', poses: ['talk', 'idle', 'talk'] },
        yaw: spot[2] + a + PI,
      });
    });
  },
  stage: (spot, _, random) => {
    const many = 7 + floor(random() * 7);
    const crowd = Array.from({ length: many }, (_, k) => {
      const row = k % 2;
      const a = ((k + 0.5) / many - 0.5) * 2.5 + (random() - 0.5) * 0.12;
      const r = 2.7 + row * 0.95 + random() * 0.4;
      const at = /** @type {[number, number]} */ ([sin(a) * r, cos(a) * r]);
      return slot(spot, at, [sin(a) * (r + 1), cos(a) * (r + 1)], {
        ...{ role: 'crowd', poses: ['idle', 'idle', 'phone', 'talk'] },
        yaw: spot[2] + a + PI,
      });
    });
    return [slot(spot, [0, 0], [0, -0.9], { role: 'player', poses: ['phone'] }), ...crowd];
  },
  stop: (spot, _, random) =>
    Array.from({ length: 9 }, (_, k) => {
      const at = /** @type {[number, number]} */ ([-(0.25 + random() * 1.1), (k - 4) * 1.7 + (random() - 0.5) * 0.8]);
      return slot(spot, at, [at[0] - 0.9, at[1]], {
        ...{ role: 'wait', poses: ['idle', 'phone', 'idle', 'talk'] },
        yaw: spot[2] + PI / 2 + (random() - 0.5) * 0.9,
      });
    }),
};

/**
 * @param {Kind} kind
 * @param {string} id
 * @param {Spot} spot
 * @param {number} base
 * @param {() => number} random
 * @returns {Scene}
 */
export const layScene = (kind, id, spot, base, random) => ({
  ...{ id, kind, x: spot[0], z: spot[1], yaw: spot[2] },
  slots: LAID[kind](spot, base, random),
});

/**
 * @param {Slot[]} slots
 * @param {number} k
 */
export function queueGap(slots, k) {
  let ahead = k;
  while (ahead > 1 && !slots[ahead - 1].who) ahead--;
  return ahead;
}

/**
 * @param {{ x: number, z: number }} a
 * @param {{ x: number, z: number }} b
 */
export const far = (a, b) => hypot(a.x - b.x, a.z - b.z);
