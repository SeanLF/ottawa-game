const GOODS = [
  'Warm bread',
  'A birthday cake',
  'Library books',
  'Fresh tulips',
  'A repaired violin',
  'Soup for a neighbour',
  'Skates, just sharpened',
  'A box of tomatoes',
];

const LOADS = [
  'Six crates of apples',
  'A sofa',
  'Firewood for the rink hut',
  'A canoe rack',
  'Chairs for a wedding',
  'Compost for the allotments',
];

const PACE = 4.6;
const CARGO_PACE = 3.6;
const GRACE = 22;

/**
 * @param {number} done
 * @returns {[number, number]}
 */
const jobRange = (done) => [260 + done * 40, 620 + done * 60];

/**
 * @param {number} metres
 * @param {boolean} cargo
 */
const jobTime = (metres, cargo) => metres / (cargo ? CARGO_PACE : PACE) + GRACE;

/**
 * @param {{
 *   from: { x: number, z: number }, done: number, random: () => number,
 *   doors: number, door: (i: number) => number[],
 *   blocked: (x: number, z: number) => boolean, placeName: (x: number, z: number) => string,
 *   cargo?: boolean,
 * }} ask
 */
export function pickJob({ from, done, random, doors, door, blocked, placeName, cargo = false }) {
  const [near, far] = jobRange(done);
  for (let i = 0; i < 400; i++) {
    const [x, z] = door(Math.floor(random() * doors));
    const metres = Math.hypot(x - from.x, z - from.z);
    if (metres < near || metres > far || blocked((x + from.x) / 2, (z + from.z) / 2)) continue;
    const goods = cargo ? LOADS : GOODS;
    return {
      ...{ x, z, cargo, worth: cargo ? 3 : 1, left: jobTime(metres, cargo) },
      what: goods[Math.floor(random() * goods.length)],
      to: placeName(x, z),
    };
  }
  return null;
}
