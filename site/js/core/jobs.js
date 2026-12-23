export const GOODS = [
  'Warm bread',
  'A birthday cake',
  'Library books',
  'Fresh tulips',
  'A repaired violin',
  'Soup for a neighbour',
  'Skates, just sharpened',
  'A box of tomatoes',
];

const PACE = 4.6;
const GRACE = 22;

/**
 * Where the next delivery may go: far enough to be a ride, further as you get better.
 * @param {number} done deliveries finished so far
 * @returns {[number, number]} shortest and longest distance in metres
 */
export const jobRange = (done) => [260 + done * 40, 620 + done * 60];

/**
 * @param {number} metres
 * @returns {number} seconds allowed
 */
export const jobTime = (metres) => metres / PACE + GRACE;

/**
 * @param {{
 *   from: { x: number, z: number }, done: number, random: () => number,
 *   doors: number, door: (i: number) => number[],
 *   blocked: (x: number, z: number) => boolean, placeName: (x: number, z: number) => string,
 * }} ask
 */
export function pickJob({ from, done, random, doors, door, blocked, placeName }) {
  const [near, far] = jobRange(done);
  for (let i = 0; i < 400; i++) {
    const [x, z] = door(Math.floor(random() * doors));
    const metres = Math.hypot(x - from.x, z - from.z);
    if (metres < near || metres > far || blocked((x + from.x) / 2, (z + from.z) / 2)) continue;
    return { x, z, left: jobTime(metres), what: GOODS[Math.floor(random() * GOODS.length)], to: placeName(x, z) };
  }
  return null;
}
