import { nearParliament } from './cliffs.js';
import { eachVertex } from './valley.js';

/** @typedef {import('./valley.js').Valley} Valley */

export const SAND = 26;
const ROCK = [
  { place: 'Rideau Falls', box: [100, -1920, 330, -1630] },
  { place: 'Rockcliffe', box: [1400, -4040, 3000, -3520] },
];
const HULL = [{ place: 'the shore across from Parliament', box: [-1100, -760, -440, -60] }];
const BEACHES = [
  { place: 'Britannia', box: [-8800, 5500, -7500, 7940] },
  { place: 'Westboro', box: [-5000, 2100, -3980, 3820] },
];

/**
 * @param {{ box: number[] }[]} places
 * @param {number} x
 * @param {number} z
 */
const within = (places, x, z) => places.some(({ box: [x0, z0, x1, z1] }) => x > x0 && z > z0 && x < x1 && z < z1);

/**
 * @param {Valley} valley
 * @returns {Valley['kinds']}
 */
export function greenBanks(valley) {
  const kinds = valley.kinds.slice();
  const [cliff, quay, beach, forest, meadow] = ['cliff', 'quay', 'beach', 'forest', 'meadow'].map((name) =>
    valley.names.indexOf(name),
  );
  eachVertex(valley, (x, z, at) => {
    if (kinds[at] === cliff && within(HULL, x, z)) kinds[at] = quay;
    if (kinds[at] === cliff && !nearParliament(x, z) && !within(ROCK, x, z)) kinds[at] = forest;
    if (kinds[at] === beach && !within(BEACHES, x, z)) kinds[at] = meadow;
  });
  return kinds;
}
