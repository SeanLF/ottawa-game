/** @typedef {import('./people.js').Cast} Cast */
/** @typedef {'spring' | 'summer' | 'autumn' | 'winter'} Season */
/**
 * @typedef {{
 *   top: number, bottom: number, coat: number, hat: number, shoe: number, scarf: number,
 *   wears: number, style: number, cut: number,
 * }} Outfit
 */
/** @typedef {{ who: number, hair: number, scale: number, beat: number } & Record<Season, Outfit>} Look */
/** @typedef {Record<string, number>} Odds */

const TOPS =
  '#a8322c #2f5a80 #d9ceb8 #3f6a4a #c98a2b #34373d #2b6a6c #b55c3c #9db7c9 #6d2a3a #8a9a7b #5d6b78 #c98f93 #5a3b5c #c2a983';
const BOTTOMS = '#31465f #1f2125 #6f8aa5 #55585e #94805f #232c40 #565a3e #4e3b2e';
const PARKAS =
  '#1d1f24 #27365a #97261f #3c4630 #4a3324 #d9d5ca #2f6a70 #c98f1e #2b2f36 #5b2536 #2559a0 #5d646c #b7a381 #34543f #584068 #cf9aa0';
const PUFFERS = '#b5302c #1d2025 #2a5aa6 #d3a022 #3f7f78 #8f97a0 #2b3a55 #7a3f78 #c4602a #dedbd2 #2f5b42 #c98b98';
const WOOLS = '#a9804f #2a2d33 #27324a #6a2430 #1d1f24 #2f4a38 #c4b69a #6d6c6b #7d4a34';
const SNOWSUITS = '#c23a30 #2f66b0 #6b4a9c #2c9098 #c65f86 #d6932b #5c8f3c #d9622b';
const WARM_LEGS = '#17181b #1f2125 #26282d #232c40 #31465f #4f6a8a #9a855f #3d3a34 #1b1c20 #55585e';
const SNOW_LEGS = '#17181b #26282d #1f2838 #3a3f46';
const KNITS = '#1c1d21 #8a3a3f #d8cfba #2f5a80 #c98a2b #2b2e34 #5d6b78 #3f6a4a #a8322c #c98f93 #2b6a6c #6d4a7a #8a9a7b';
const SECONDS = '#1c1e22 #d8d4c8 #8f97a0 #27324a #3a3d43 #b7bcc0';
const BOOTS = '#1b1b1d #3a2a1e #45484d #5f412b #242a33 #8b6a45 #1b1b1d #74402c';
const SCARVES = '#8a9a7b #6d2a3a #2f5a80 #c2a983 #2b6a6c #c98f93 #5d6b78';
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

export const SLOTS = {
  outer: { shift: 0, most: 15, garments: ['parka', 'puffer', 'coat'] },
  legs: { shift: 4, most: 7, garments: ['trousers', 'snow'] },
  feet: { shift: 7, most: 7, garments: ['boots', 'low', 'skates'] },
  hands: { shift: 10, most: 3, garments: ['mittens'] },
  head: { shift: 12, most: 15, garments: ['tuque', 'beanie', 'hood'] },
  neck: { shift: 16, most: 7, garments: ['scarf', 'hood'] },
  back: { shift: 19, most: 3, garments: ['pack'] },
};
export const STYLES = ['canvas', 'quilt', 'wool'];
export const FURS = ['#8c7657', '#d6cfc0', '#2b2724', '#85807a'];
export const BAGS = ['#1b1c1f', '#26324a', '#5a5e63', '#7b2b2a', '#3f4a35', '#2a5a80', '#8a6b45', '#1b1c1f'];
export const CUTS = {
  fur: { shift: 0, names: ['brown', 'cream', 'black', 'grey', 'none'] },
  man: { shift: 3, names: ['no', 'yes'] },
  hat: { shift: 4, names: ['plain', 'stripes', 'band', 'flecks'] },
  coat: { shift: 6, names: ['plain', 'yoke', 'sides', 'blotches'] },
  glove: { shift: 8, names: ['dark', 'knitted'] },
  bag: { shift: 9, names: BAGS },
  seat: { shift: 12, names: ['no', 'yes'] },
};
/** @type {Season[]} */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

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
 * @param {Odds} odds
 * @param {number} r
 */
function drawn(odds, r) {
  let left = r * Object.values(odds).reduce((sum, n) => sum + n, 0);
  for (const [name, n] of Object.entries(odds)) {
    left -= n;
    if (left < 0) return name;
  }
  return '';
}

/**
 * @param {string} inks
 * @param {number} r
 * @param {number[]} taken
 */
function unlike(inks, r, taken) {
  const list = inks.split(' ');
  const from = Math.floor(r * list.length);
  for (let k = 0; k < list.length; k++) {
    const found = ink(list[(from + k) % list.length]);
    if (!taken.includes(found)) return found;
  }
  return ink(list[from % list.length]);
}

/**
 * @param {ArrayLike<number>} segs
 * @param {number} i
 */
export const seedOf = (segs, i) => (segs[i] * 1.37 + segs[i + 1] * 7.1 + segs[i + 5] * 991 + segs[i + 6] * 57) % 9973;

/**
 * @param {number} snow
 * @param {number} fall
 * @param {number} spring
 * @returns {Season}
 */
export const seasonOf = (snow, fall, spring) =>
  snow > 0.5 ? 'winter' : fall > 0.5 ? 'autumn' : spring > 0.5 ? 'spring' : 'summer';

/** @param {Partial<Record<keyof typeof CUTS, string>>} names */
function cutting(names) {
  let out = 0;
  for (const [what, { shift, names: known }] of Object.entries(CUTS)) {
    const name = names[/** @type {keyof typeof CUTS} */ (what)];
    if (name) out += known.indexOf(name) << shift;
  }
  return out;
}

/** @param {Partial<Record<keyof typeof SLOTS, string>>} names */
function wearing(names) {
  let out = 0;
  for (const [slot, { shift, garments }] of Object.entries(SLOTS)) {
    const name = names[/** @type {keyof typeof SLOTS} */ (slot)];
    if (name) out += (garments.indexOf(name) + 1) << shift;
  }
  return out;
}

/**
 * @param {number} wears
 * @param {keyof typeof SLOTS} slot
 * @returns {string | undefined}
 */
export function worn(wears, slot) {
  const { shift, most, garments } = SLOTS[slot];
  return garments[((wears >> shift) & most) - 1];
}

/** @type {Record<string, { style: string, inks: string, odds: Record<'legs' | 'head' | 'neck' | 'coat', Odds> }>} */
const COATS = {
  parka: {
    ...{ style: 'canvas', inks: PARKAS },
    odds: {
      legs: { '': 6, snow: 1 },
      head: { beanie: 6, tuque: 2, hood: 2, '': 2 },
      neck: { hood: 7, scarf: 2, '': 1 },
      coat: { plain: 6, yoke: 2, sides: 2 },
    },
  },
  puffer: {
    ...{ style: 'quilt', inks: PUFFERS },
    odds: {
      legs: { '': 5, snow: 1 },
      head: { beanie: 6, tuque: 2, '': 2 },
      neck: { hood: 3, scarf: 3, '': 4 },
      coat: { plain: 7, yoke: 2, sides: 1 },
    },
  },
  coat: {
    ...{ style: 'wool', inks: WOOLS },
    odds: { legs: { '': 1 }, head: { beanie: 4, tuque: 1, '': 4 }, neck: { scarf: 7, '': 3 }, coat: { plain: 1 } },
  },
  snowsuit: {
    ...{ style: 'quilt', inks: SNOWSUITS },
    odds: {
      legs: { snow: 1 },
      head: { beanie: 4, tuque: 4, hood: 1 },
      neck: { hood: 4, scarf: 3, '': 2 },
      coat: { plain: 3, yoke: 2, sides: 1, blotches: 3 },
    },
  },
};
/** @type {Record<string, Odds>} */
const WINTER = {
  woman: { parka: 9, puffer: 7, coat: 5 },
  man: { parka: 11, puffer: 6, coat: 3 },
  old: { parka: 9, puffer: 3, coat: 7 },
  child: { snowsuit: 9, parka: 2 },
  chair: { puffer: 1 },
};

/**
 * @param {Outfit} plain
 * @param {Cast['about']} about
 * @param {number} seed
 * @param {{ beside: Outfit[], ice: boolean }} where
 * @returns {Outfit}
 */
function winter(plain, about, seed, { beside, ice }) {
  const by = (/** @type {number} */ salt) => chance(seed, 20 + salt);
  const young = about.kind === 'girl' || about.kind === 'boy';
  const kind = about.with === 'chair' ? 'chair' : young ? 'child' : about.old ? 'old' : about.kind;
  const name = drawn(WINTER[kind], by(0));
  const { style, inks, odds } = COATS[name];
  const coat = unlike(
    inks,
    by(1),
    beside.map((b) => b.coat),
  );
  const head = about.cover ? '' : drawn(odds.head, by(2));
  const legs = about.cover ? '' : drawn(odds.legs, by(4));
  const pattern = drawn(odds.coat, by(5));
  const suit = young && by(6) < 0.6;
  const tall = by(8) < (young ? 0.6 : about.kind === 'woman' ? 0.4 : 0.12);
  return {
    ...plain,
    coat,
    bottom: suit ? coat : unlike(legs ? SNOW_LEGS : WARM_LEGS, by(7), [coat]),
    hat: unlike(KNITS, by(9), [coat]),
    scarf: unlike(pattern === 'plain' ? SCARVES : SECONDS, by(10), [coat]),
    shoe: unlike(BOOTS, by(11), []),
    style: STYLES.indexOf(style),
    cut: cutting({
      fur: name === 'parka' ? at(['brown', 'cream', 'black', 'grey', 'none', 'none'], by(12)) : 'none',
      hat: drawn({ plain: 5, stripes: 4, band: 2, flecks: 1 }, by(13)),
      coat: pattern,
      glove: by(14) < (young ? 0.7 : 0.25) ? 'knitted' : 'dark',
      bag: at(BAGS, by(15)),
      seat: kind === 'chair' ? 'yes' : 'no',
    }),
    wears: wearing({
      outer: name === 'snowsuit' ? 'puffer' : name,
      legs: legs || (about.bare ? 'trousers' : ''),
      feet: ice ? 'skates' : tall ? 'boots' : 'low',
      hands: young || by(16) < 0.85 ? 'mittens' : '',
      head,
      neck: head === 'hood' ? '' : drawn(odds.neck, by(3)),
      back: kind !== 'chair' && by(17) < 0.22 ? 'pack' : '',
    }),
  };
}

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
 * @param {{ beside?: Look[], who?: 'anyone' | 'rider' | 'adult' | 'chair', ice?: boolean }} [wish]
 * @returns {Look}
 */
export function dress(cast, seed, { beside = [], who: kind = 'anyone', ice = false } = {}) {
  const { chair, cane, child, adult } = groupsOf(cast);
  const r = kind === 'adult' ? 1 : chance(seed, 1);
  const some = kind === 'chair' ? chair : kind === 'anyone' ? (r < 0.014 ? chair : r < 0.024 ? cane : null) : null;
  const group = some ?? (r < 0.12 ? child : adult);
  let who = at(group, chance(seed, 2));
  for (let k = 0; k < group.length && beside.some((b) => b.who === who); k++)
    who = group[(group.indexOf(who) + 1) % group.length];
  const { about } = cast[who];
  const top = unlike(
    TOPS,
    chance(seed, 3),
    beside.map((b) => b.summer.top),
  );
  const plain = {
    ...{ top, bottom: unlike(BOTTOMS, chance(seed, 4), [top]), coat: top, hat: top, shoe: ink('#3b2c22'), scarf: top },
    ...{ wears: 0, style: 0, cut: 0 },
  };
  return {
    who,
    hair: about.cover ? unlike(SCARVES, chance(seed, 5), [top]) : ink(HAIR[at(about.hair, chance(seed, 5))]),
    scale: 0.95 + chance(seed, 8) * 0.09,
    beat: chance(seed, 13),
    spring: plain,
    summer: plain,
    autumn: plain,
    winter: winter(plain, about, seed, { beside: beside.map((b) => b.winter), ice }),
  };
}

/**
 * @param {Look} look
 * @param {number} colour
 * @returns {Look}
 */
export function painted(look, colour) {
  const out = { ...look };
  for (const season of SEASONS) out[season] = { ...look[season], top: colour, coat: colour };
  return out;
}

/**
 * @param {Look} look
 * @param {Season} season
 */
export function outline(look, season) {
  const outfit = look[season];
  const head = worn(outfit.wears, 'head');
  return {
    body: worn(outfit.wears, 'outer') ? outfit.coat : outfit.top,
    legs: outfit.bottom,
    head: head === 'hood' ? outfit.coat : head ? outfit.hat : look.hair,
  };
}
