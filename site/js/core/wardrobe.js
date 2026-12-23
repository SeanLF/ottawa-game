/** @typedef {import('./people.js').Cast} Cast */
/** @typedef {{ who: number, top: number, bottom: number, hair: number, coat: number, hat: number, scale: number, worn: number }} Look */

const TOPS = [
  '#a8322c',
  '#2f5a80',
  '#d9ceb8',
  '#3f6a4a',
  '#c98a2b',
  '#34373d',
  '#2b6a6c',
  '#b55c3c',
  '#9db7c9',
  '#6d2a3a',
  '#8a9a7b',
  '#5d6b78',
  '#c98f93',
  '#5a3b5c',
  '#c2a983',
];
const BOTTOMS = ['#31465f', '#1f2125', '#6f8aa5', '#55585e', '#94805f', '#232c40', '#565a3e', '#4e3b2e'];
const COATS = [
  '#27324a',
  '#93402f',
  '#a9804f',
  '#1d1f24',
  '#2f4a38',
  '#6a6e74',
  '#b78425',
  '#5e2230',
  '#33646a',
  '#c9bda6',
];
const SCARVES = ['#8a9a7b', '#6d2a3a', '#2f5a80', '#c2a983', '#2b6a6c', '#c98f93', '#5d6b78'];
/** @type {Record<string, string>} */
const HAIR = {
  black: '#17130f',
  dark: '#2c1f17',
  brown: '#4a3121',
  chestnut: '#5f3520',
  auburn: '#74351d',
  fair: '#8f6c43',
  blond: '#b08a55',
  grey: '#8b8883',
  white: '#cfcbc3',
};
export const HAT = 1;
export const SCARF = 2;
export const COAT = 4;
export const QUILT = 8;
export const PROP = 16;
export const GAZE = 32;
export const INDOORS = 2048;
export const FARTHEST = 1.4;
export const STEPS = 31;

/**
 * @param {number} worn
 * @param {{ prop: boolean, gaze: number, indoors: boolean }} who
 */
export function packed(worn, { prop, gaze, indoors }) {
  const turned = Math.round(Math.max(-1, Math.min(1, gaze / FARTHEST)) * STEPS);
  return worn + (prop ? PROP : 0) + (STEPS + turned) * GAZE + (indoors ? INDOORS : 0);
}
/** @param {number} n */
export const unpacked = (n) => ({
  ...{ worn: n & (PROP - 1), prop: (n & PROP) > 0, indoors: (n & INDOORS) > 0 },
  gaze: ((Math.floor(n / GAZE) & (STEPS * 2 + 1)) / STEPS - 1) * FARTHEST,
});

/** @param {number} c */
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * @param {string} hex
 * @returns {number}
 */
export function ink(hex) {
  let out = 0;
  for (const at of [1, 3, 5]) {
    const byte = Math.round(Math.sqrt(linear(Number.parseInt(hex.slice(at, at + 2), 16) / 255)) * 255);
    out = out * 256 + byte;
  }
  return out;
}

/**
 * @param {number} seed
 * @param {number} salt
 */
const chance = (seed, salt) => {
  const s = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * @template T
 * @param {T[]} list
 * @param {number} r
 */
const at = (list, r) => list[Math.floor(r * list.length) % list.length];

/**
 * @param {ArrayLike<number>} segs
 * @param {number} i
 */
export const seedOf = (segs, i) => (segs[i] * 1.37 + segs[i + 1] * 7.1 + segs[i + 5] * 991 + segs[i + 6] * 57) % 9973;

/** @type {WeakMap<Cast[], Record<'chair' | 'cane' | 'child' | 'adult', number[]>>} */
const groups = new WeakMap();

/** @param {Cast[]} cast */
function groupsOf(cast) {
  let found = groups.get(cast);
  if (!found) {
    found = { chair: [], cane: [], child: [], adult: [] };
    for (const [who, { about }] of cast.entries())
      found[about.with ?? (about.kind === 'girl' || about.kind === 'boy' ? 'child' : 'adult')].push(who);
    groups.set(cast, found);
  }
  return found;
}

/**
 * @param {Cast[]} cast
 * @param {number} seed
 * @param {{ beside?: Look[], who?: 'anyone' | 'rider' | 'adult' | 'chair' }} [wish]
 * @returns {Look}
 */
export function dress(cast, seed, { beside = [], who: kind = 'anyone' } = {}) {
  const { chair, cane, child, adult } = groupsOf(cast);
  const r = kind === 'adult' ? 1 : chance(seed, 1);
  const some = kind === 'chair' ? chair : kind === 'anyone' ? (r < 0.014 ? chair : r < 0.024 ? cane : null) : null;
  const group = some ?? (r < 0.12 ? child : adult);
  let who = at(group, chance(seed, 2));
  let top = Math.floor(chance(seed, 3) * TOPS.length);
  for (let k = 0; k < group.length && beside.some((b) => b.who === who); k++)
    who = group[(group.indexOf(who) + 1) % group.length];
  for (let k = 0; k < TOPS.length && beside.some((b) => b.top === ink(TOPS[top])); k++) top = (top + 1) % TOPS.length;
  const { cover, hair } = cast[who].about;
  const bottom = at(BOTTOMS, chance(seed, 4));
  return {
    who,
    top: ink(TOPS[top]),
    bottom: ink(bottom),
    hair: ink(cover ? at(SCARVES, chance(seed, 5)) : HAIR[at(hair, chance(seed, 5))]),
    coat: ink(COATS[(top * 7 + Math.floor(chance(seed, 6) * 3)) % COATS.length]),
    hat: ink(TOPS[(top + 4 + Math.floor(chance(seed, 7) * 7)) % TOPS.length]),
    scale: 0.95 + chance(seed, 8) * 0.09,
    worn:
      (!cover && chance(seed, 9) < 0.72 ? HAT : 0) +
      (!cover && chance(seed, 10) < 0.6 ? SCARF : 0) +
      (chance(seed, 11) < 0.88 ? COAT : 0) +
      (chance(seed, 12) < 0.5 ? QUILT : 0),
  };
}
