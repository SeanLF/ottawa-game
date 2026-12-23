import { chance, choose } from './lots.js';

/** @typedef {import('./lots.js').Lots} Lots */
/** @typedef {'brick' | 'stone' | 'clapboard' | 'board' | 'timber' | 'tile' | 'render' | 'concrete' | 'metal' | 'glass'} Wall */
/** @typedef {'sash' | 'casement' | 'strip' | 'slit' | 'factory' | 'curtain' | 'lattice'} WindowKind */
/** @typedef {'flat' | 'gable' | 'facing' | 'hip' | 'mansard' | 'shed' | 'saw' | 'bellcast'} RoofKind */
/** @typedef {'gravel' | 'garden' | 'seam' | 'slate' | 'plates' | 'corrugated' | 'copper'} Roofing */
/** @typedef {'none' | 'porch' | 'bays' | 'gallery' | 'tower' | 'hall'} Ribs */
/** @typedef {'front' | 'party' | 'court'} Face */
/** @typedef {'even' | 'pairs' | 'middle'} Rhythm */
/** @typedef {'flat' | 'soldier' | 'arch' | 'hood'} Lintel */
/** @typedef {'plain' | 'bands' | 'dentils' | 'brackets'} Cap */
/** @typedef {'none' | 'sign' | 'mural' | 'ivy' | 'scar'} Party */
/** @typedef {'home' | 'shop' | 'food' | 'late' | 'workshop' | 'shared' | 'lobby' | 'school' | 'station' | 'blank'} Use */
/**
 * @typedef {object} Fabric
 * @property {string} id
 * @property {number} storey
 * @property {Wall} wall
 * @property {string[]} colours
 * @property {string} trim
 * @property {string[]} [trims]
 * @property {WindowKind} window
 * @property {number} bay
 * @property {number} glass
 * @property {Partial<Record<Exclude<RoofKind, 'facing'>, number>>} roof
 * @property {string[]} roofing
 * @property {number} wear
 * @property {Partial<Record<Wall, number>>} [base]
 * @property {{ ribs: Exclude<Ribs, 'none'>, every: number }} [frame]
 * @property {Record<string, number>} has
 */
/**
 * @typedef {object} Side
 * @property {Face} face
 * @property {number} width
 * @property {number} margin
 * @property {number} bays
 * @property {number} bay
 * @property {number} loggia
 */
/** @typedef {{ rows: number, front: number, middle: number, back: number }} Grid */
/** @typedef {Grid & { rooms: number, doors: 'low' | 'high' | 'middle' | 'none', flats: { side: number, bay: number } | null, court: number }} Plan */
/** @typedef {{ shop: number, from: number, to: number, door: number, bays: [number, number] }} Unit */
/**
 * @typedef {object} Layout
 * @property {Plan} plan
 * @property {number} seed
 * @property {Use} use
 * @property {number} width
 * @property {number} depth
 * @property {number} forward
 * @property {number} pier
 * @property {number} floors
 * @property {number} plinth
 * @property {number} ground
 * @property {number} storey
 * @property {number} eaves
 * @property {{ kind: RoofKind, rise: number, overhang: number, lean: number, teeth: number, roofing: Roofing }} roof
 * @property {{ x: number, z: number, width: number, depth: number, height: number, masonry: boolean }} topper
 * @property {Side[]} sides
 * @property {{ kind: WindowKind, width: number, height: number, sill: number, rhythm: Rhythm, bars: number }} window
 * @property {{ width: number, height: number }} door
 * @property {{ riser: number, head: number, band: number, awning: boolean }} shop
 * @property {{ side: number, bay: number, storey: number }} blind
 * @property {{ kind: Ribs, bays: number }} ribs
 * @property {{ body: Wall, base: Wall, top: Wall }} walls
 * @property {{ wall: string, trim: string, door: string, roof: string, base: string, top: string }} colours
 * @property {{ lintel: Lintel, cap: Cap, quoins: boolean, courses: boolean, patch: boolean, attic: boolean, party: Party }} detail
 * @property {number} wear
 */
/** @typedef {{ side: number, rank: number, u: number, y: number, width: number, height: number }} Fascia */
/** @typedef {{ kind: 'window' | 'blind' | 'door' | 'shopfront' | 'gate' | 'portal' | 'attic' | 'loggia', u: number, y: number, width: number, height: number, shop?: number }} Opening */

/** @type {Wall[]} */
export const WALLS = ['brick', 'stone', 'clapboard', 'board', 'timber', 'tile', 'render', 'concrete', 'metal', 'glass'];
/** @type {WindowKind[]} */
export const WINDOWS = ['sash', 'casement', 'strip', 'slit', 'factory', 'curtain', 'lattice'];
/** @type {RoofKind[]} */
export const ROOFS = ['flat', 'gable', 'facing', 'hip', 'mansard', 'shed', 'saw', 'bellcast'];
/** @type {Roofing[]} */
export const ROOFINGS = ['gravel', 'garden', 'seam', 'slate', 'plates', 'corrugated', 'copper'];
/** @type {Ribs[]} */
export const RIBS = ['none', 'porch', 'bays', 'gallery', 'tower', 'hall'];
/** @type {Face[]} */
export const FACES = ['front', 'party', 'court'];
/** @type {Rhythm[]} */
export const RHYTHMS = ['even', 'pairs', 'middle'];
/** @type {Lintel[]} */
export const LINTELS = ['flat', 'soldier', 'arch', 'hood'];
/** @type {Cap[]} */
export const CAPS = ['plain', 'bands', 'dentils', 'brackets'];
/** @type {Party[]} */
export const PARTIES = ['none', 'sign', 'mural', 'ivy', 'scar'];
/** @type {Use[]} */
export const USES = ['home', 'shop', 'food', 'late', 'workshop', 'shared', 'lobby', 'school', 'station', 'blank'];

const LEFT = 16;
const RIGHT = 32;
const BACK = 64;
const FASCIA = 0.16;
const PAIR_SHIFT = 0.13;
const MIDDLE_WIDTH = 1.45;
const COURT_SCALE = 0.82;
const WORKSHOP_SILL = 1.05;
const SHOP_AREA = 35;
const SHOP_DEPTH = [8, 14];
const SHOP_FRONT = 6.5;
const STAIR = 7;
export const MOST_SHOPS = 4;
export const DOORS_AT = ['low', 'high', 'middle', 'none'];
const REVERSED = [true, true, false, false];
/** @type {Set<Use>} */
const TRADES = new Set(['shop', 'food', 'late']);
const COPPER = new Set(['#64867b', '#6ea08c', '#5f8f80']);
const GARDEN = '#5d7446';
const DOORS = [
  '#7a2a24',
  '#2f5a49',
  '#34536f',
  '#b8862f',
  '#1f5a5c',
  '#34383c',
  '#a5502f',
  '#5d7f93',
  '#d3c7a8',
  '#6a4260',
  '#7b5836',
  '#8f9a5b',
];
/** @type {Record<Wall, string[]>} */
const SKINS = {
  brick: ['#7a4a3a', '#8b6a55', '#6a4a40', '#9a7f68'],
  stone: ['#8f897b', '#a09783', '#7f7b70', '#b0a58f'],
  clapboard: ['#b9b2a2', '#7d8a86', '#9a8a6a', '#6d7a83'],
  board: ['#a5825c', '#8a5a44', '#7d8069'],
  timber: ['#8a6b4c', '#6a5442', '#a08564'],
  tile: ['#5d6a66', '#8d8574', '#4a5a66', '#a09a8c'],
  render: ['#b9ae99', '#8d9488', '#a88a70', '#c9c0ae', '#6f7b80'],
  concrete: ['#918b80', '#a39c8f'],
  metal: ['#6f7678', '#8a8478', '#4f5a5c', '#8a5f48'],
  glass: ['#5d6f75'],
};
/** @type {Partial<Record<Wall, Wall[]>>} */
const ADDITIONS = {
  brick: ['metal', 'timber', 'render', 'brick', 'clapboard'],
  stone: ['metal', 'timber', 'brick'],
  render: ['metal', 'timber', 'tile'],
  tile: ['metal', 'glass'],
  concrete: ['metal', 'timber'],
  timber: ['metal', 'glass'],
  clapboard: ['clapboard', 'metal'],
};
/** @type {Wall[]} */
const METAL = ['metal'];
/** @type {Record<WindowKind, (bay: number, storey: number, share: number, u: number) => [number, number]>} */
const PROPORTIONS = {
  sash: (bay, storey, share, u) => upright(bay * storey * share, 1.5 + u * 0.6),
  casement: (bay, storey, share, u) => upright(bay * storey * share, 1.15 + u * 0.6),
  strip: (bay, storey, share, u) => [bay * (0.86 + u * 0.1), Math.min(1.6, (storey * share) / 0.9 + 0.2)],
  slit: (bay, storey, share, u) => [bay * share * (1 + u * 0.35), storey * 0.72],
  factory: (bay, storey, share, u) => [bay * (0.72 + u * 0.14), (storey * share) / 0.72],
  curtain: (bay, storey, share, u) => [bay * 0.95, storey * Math.min(0.88, share * (1.05 + u * 0.1))],
  lattice: (bay, storey, share, u) => [bay * (0.62 + u * 0.2), (storey * share) / 0.6],
};

/**
 * @param {number} area
 * @param {number} aspect
 * @returns {[number, number]}
 */
const upright = (area, aspect) => {
  const width = Math.sqrt(area / aspect);
  return [width, width * aspect];
};
/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const GRAVEL = ['#6b665e', '#55524d', '#7d776c', '#8f8a80', '#4f4d4a', '#75695c'];
/**
 * @template T
 * @param {T[]} list
 * @param {number} u
 */
const among = (list, u) => list[Math.floor(u * list.length)];

/**
 * @param {Lots} lots
 * @param {number} i
 */
function seedOf(lots, i) {
  let t = Math.imul(lots.seed[i] + 1, 0x9e3779b1) ^ Math.imul(Math.round(lots.x[i] * 2), 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 15), 0xc2b2ae35) ^ Math.imul(Math.round(lots.z[i] * 2), 0x27d4eb2f);
  return (t ^ (t >>> 13)) >>> 0;
}

/**
 * @param {number} seed
 * @returns {() => number}
 */
function dice(seed) {
  let n = 0;
  return () => chance(seed, ++n);
}

/**
 * @param {number} bays
 * @param {number} bay
 * @param {number} pitch
 */
const unitOf = (bays, bay, pitch) => clamp(Math.round(pitch / bay), 1, bays);

/**
 * @param {number} k
 * @param {number} count
 * @param {number} bays
 */
const cut = (k, count, bays) => Math.floor((k * bays) / count);

/**
 * @param {Pick<Side, 'width' | 'margin' | 'bays' | 'bay'>} side
 * @param {number} count
 * @returns {number[]}
 */
const sizes = (side, count) =>
  Array.from({ length: count }, (_, k) => {
    const edge = (/** @type {number} */ n) =>
      n === 0 ? 0 : n === count ? side.width : side.margin + cut(n, count, side.bays) * side.bay;
    return edge(k + 1) - edge(k);
  });

/**
 * @param {Side[]} sides
 * @param {number} floors
 * @param {number} frontage
 * @returns {Grid | null}
 */
function shopsIn(sides, floors, frontage) {
  const [across, right, rear, left] = sides;
  const flank = right.face === 'front' || left.face === 'front';
  const through = rear.face === 'front';
  const need = SHOP_AREA + (floors > 1 ? STAIR : 0);
  const [least, most] = SHOP_DEPTH;
  const columns = (/** @type {number} */ deep) => {
    for (let n = clamp(Math.round(across.width / frontage), 1, Math.min(15, across.bays)); n > 0; n--)
      if (Math.min(...sizes(across, n)) * Math.min(deep, most) >= need) return n;
    return 0;
  };
  const limit = flank ? 7 : through ? 2 : 1;
  for (let rows = clamp(Math.round(right.width / 11), 1, Math.min(limit, right.bays)); rows > 0; rows--) {
    const deep = sizes(right, rows);
    if (rows > 1 && Math.min(...deep) < least) continue;
    const front = columns(deep[0]);
    if (rows === 1) return front ? { rows, front, middle: 1, back: front } : null;
    const shallow = Math.min(...deep);
    const halves = Math.min(...sizes(across, 2)) >= least && right.face === 'front' && left.face === 'front';
    const middle = across.bays > 1 && halves ? 2 : 1;
    const back = through ? columns(deep[rows - 1]) : middle;
    if (front && back && shallow * Math.min(across.width / middle, most) >= need) return { rows, front, middle, back };
  }
  return null;
}

/**
 * @param {Pick<Layout, 'sides' | 'plan' | 'use'>} b
 * @param {number} s
 * @returns {[low: boolean, high: boolean]}
 */
function cornersOf({ sides }, s) {
  const [low, high] = s % 2 ? [0, 2] : [3, 1];
  return [sides[low].face === 'front', sides[high].face === 'front'];
}

/**
 * @param {Pick<Layout, 'sides' | 'plan' | 'use'>} b
 * @param {number} s
 * @param {number} k
 */
function hasMainDoor({ sides, plan }, s, k) {
  if (sides[s].face !== 'front' || plan.doors === 'none') return false;
  if (s === 0) return true;
  if (s === 2) return plan.rows > 1;
  const last = sides[2].face === 'front' ? plan.rows - 1 : plan.rows;
  const across = sides[1].face === 'front' && s === 3 && (k === plan.rows - 1 ? plan.back : plan.middle) === 1;
  return k > 0 && k < last && !across;
}

/**
 * @param {Pick<Layout, 'sides' | 'plan' | 'use'>} b
 * @param {number} s
 * @returns {Unit[]}
 */
export function unitsOf(b, s) {
  const { sides, plan } = b;
  const side = sides[s];
  if (side.face === 'party') return [];
  const at = (/** @type {number} */ n) => side.margin + n * side.bay;
  if (side.face === 'court')
    return [{ shop: -1, from: at(0), to: at(side.bays), door: at(plan.court + 0.5), bays: [0, side.bays] }];
  const count = s === 0 ? plan.front : s === 2 ? plan.back : plan.rows;
  const [low, high] = cornersOf(b, s);
  const trades = TRADES.has(b.use);
  return Array.from({ length: count }, (_, k) => {
    const [from, to] = [cut(k, count, side.bays), cut(k + 1, count, side.bays)];
    const row = s === 0 ? 0 : s === 2 ? plan.rows - 1 : k;
    const columns = row === 0 ? plan.front : row === plan.rows - 1 ? plan.back : plan.middle;
    const column = s === 1 ? columns - 1 : s === 3 ? 0 : k;
    const end =
      trades && low && k === 0
        ? 'low'
        : trades && high && k === count - 1
          ? 'high'
          : /** @type {string} */ (plan.doors);
    const bay = end === 'low' ? from : end === 'high' ? to - 1 : from + Math.floor((to - from) / 2);
    const place = (/** @type {number} */ n) => at(REVERSED[s] ? side.bays - n : n);
    return {
      shop: row * 16 + column,
      from: Math.min(place(from), place(to)),
      to: Math.max(place(from), place(to)),
      door: hasMainDoor(b, s, k) ? place(bay + 0.5) : -1,
      bays: [from, to],
    };
  });
}

/**
 * @param {Layout} b
 * @returns {{ shop: number, frontage: number, depth: number, area: number }[]}
 */
export function shopsOf(b) {
  const { sides, plan, use, floors } = b;
  if (!TRADES.has(use)) return [];
  const units = sizes(sides[1], plan.rows).flatMap((deep, row) => {
    const columns = row === 0 ? plan.front : row === plan.rows - 1 ? plan.back : plan.middle;
    const inner = row > 0 && (row < plan.rows - 1 || sides[2].face !== 'front');
    return sizes(sides[0], columns).map((wide, column) => {
      const depth = Math.min(inner ? wide : deep, SHOP_DEPTH[1]);
      const frontage = inner ? deep : wide;
      return { shop: row * 16 + column, frontage, depth, area: frontage * depth - (floors > 1 ? STAIR : 0) };
    });
  });
  return units.filter(({ shop }) => rankOf(b, shop) < plan.rooms);
}

/**
 * @param {Pick<Layout, 'sides' | 'plan'>} b
 * @param {number} shop
 */
function rankOf({ sides, plan }, shop) {
  const row = shop >> 4;
  const column = shop & 15;
  if (row) return plan.front + (row - 1) * plan.middle + column;
  return sides[1].face === 'front' && sides[3].face !== 'front' ? plan.front - 1 - column : column;
}

/**
 * @param {Pick<Layout, 'sides' | 'plan' | 'use'>} b
 * @returns {Plan['flats']}
 */
function flatsIn(b) {
  const ownDoor = b.sides.some((_, s) =>
    unitsOf(b, s).some(({ shop, door }) => shop >= 0 && door >= 0 && rankOf(b, shop) === b.plan.rooms),
  );
  if (ownDoor) return null;
  for (const least of [3, 1]) {
    for (const side of [1, 3, 2, 0]) {
      const { face, bays, margin, bay: wide } = b.sides[side];
      if (face !== 'front' || bays < least) continue;
      const [low, high] = cornersOf(b, side);
      const middle = Math.floor(bays / 2);
      const units = unitsOf(b, side);
      const free = [high ? -1 : bays - 1, low ? -1 : 0, middle, middle - 1, middle + 1].find((bay) => {
        const unit = units.find(({ bays: [from, to] }) => bay >= from && bay < to);
        const u = margin + (REVERSED[side] ? bays - bay - 0.5 : bay + 0.5) * wide;
        return unit && unit.bays[1] - unit.bays[0] > 1 && Math.abs(unit.door - u) > 0.01;
      });
      if (free !== undefined) return { side, bay: free };
    }
    if (b.sides[2].face === 'court') return null;
  }
  return null;
}

/**
 * @param {Lots} lots
 * @param {number} i
 * @param {Fabric[]} fabrics
 * @returns {Layout}
 */
export function layoutOf(lots, i, fabrics) {
  const f = fabrics[lots.fabric[i]];
  const seed = seedOf(lots, i);
  const roll = dice(seed);
  const has = (/** @type {string} */ name) => roll() < (f.has[name] ?? 0);
  const wanted = USES[lots.use[i]] ?? 'home';
  const forward = (roll() * 0.9 + (seed % 7) / 70) * 0.28;
  const width = Math.max(2, lots.l[i] - 0.02);
  const depth = Math.max(1.5, lots.d[i] + forward * 2);
  const floors = Math.max(1, lots.floors[i]);
  const use = TRADES.has(wanted) && width * Math.min(depth, SHOP_DEPTH[1]) < SHOP_AREA + STAIR ? 'home' : wanted;
  const storey = f.storey * (0.94 + roll() * 0.12);
  const homely = use === 'home' || use === 'blank';
  const plinth = use === 'home' ? 0.18 + roll() * 0.55 : 0.1;
  const ground = Math.max(homely ? plinth + storey : 3.9 + roll() * 0.7, storey);

  /** @type {RoofKind} */
  let kind = choose(f.roof, roll());
  if (kind === 'gable' && roll() < (f.frame?.ribs === 'porch' ? 1 : width < 10 ? 0.65 : 0.2)) kind = 'facing';
  if (floors > 8 && kind !== 'bellcast') kind = 'flat';
  const half = (kind === 'facing' ? width : kind === 'gable' ? depth : Math.min(width, depth)) / 2;
  const steep = roll();
  const rise = {
    flat: 0.55 + steep * 0.75,
    gable: clamp(half * (0.55 + steep * 0.4), 1.2, 4.6),
    facing: clamp(half * (0.75 + steep * 0.45), 1.4, 4.9),
    hip: clamp(half * (0.45 + steep * 0.35), 1.2, 4),
    mansard: clamp(half * 0.9, 1.6, 2.7 + steep * 0.9),
    shed: clamp(depth * (0.12 + steep * 0.16), 0.8, 3),
    saw: 1.6 + steep,
    bellcast: clamp(half * 0.8, 1.6, floors > 9 ? 6 : 3 + steep * 1.2),
  }[kind];
  const cornice = has('cornice');
  const overhang =
    kind === 'flat'
      ? cornice
        ? 0.28 + roll() * 0.3
        : roll() * 0.08
      : kind === 'bellcast'
        ? 0.75
        : kind === 'saw'
          ? 0.08
          : 0.2 + roll() * 0.35;
  const cap = kind === 'flat' ? 0.45 + (cornice ? 0.45 : 0.2) : kind === 'saw' ? 0.3 : 0.28;
  const eaves = ground + (floors - 1) * storey + cap;
  const laid = among(f.roofing, roll());
  const roofColour = kind === 'flat' && laid !== GARDEN ? among(GRAVEL, roll()) : laid;
  const sheet = roll();
  /** @type {Roofing} */
  const roofing =
    kind === 'flat'
      ? roofColour === GARDEN || roll() < 0.12
        ? 'garden'
        : 'gravel'
      : COPPER.has(roofColour)
        ? 'copper'
        : f.wall === 'metal'
          ? 'corrugated'
          : f.frame || sheet < 0.4
            ? sheet < 0.7
              ? 'seam'
              : 'plates'
            : 'slate';

  const loggias = has('balcony') || has('porch') || has('laundry');
  const open =
    f.frame?.ribs === 'gallery' || f.frame?.ribs === 'tower'
      ? 2
      : f.window === 'strip' && f.wall === 'concrete'
        ? 3
        : 0;
  const pitch = f.bay * (0.9 + roll() * 0.22);
  const flags = lots.front[i];
  /** @type {Face[]} */
  const faces = [
    'front',
    flags & RIGHT ? 'front' : 'party',
    flags & BACK ? 'front' : 'court',
    flags & LEFT ? 'front' : 'party',
  ];
  const pier = 0.3 + roll() * 0.55;
  const doorRoll = roll();
  /** @type {Side[]} */
  const sides = [];
  for (let s = 0; s < 4; s++) {
    const w = s % 2 ? depth : width;
    const margin = Math.min(pier, w * 0.12);
    const bays = clamp(Math.round((w - margin * 2) / pitch), 1, 60);
    const bay = (w - margin * 2) / bays;
    sides.push({
      face: faces[s],
      width: w,
      margin,
      bays,
      bay,
      loggia: faces[s] === 'court' ? (loggias ? 2 + (seed % 2) : 0) : faces[s] === 'front' && loggias ? open : 0,
    });
  }

  const trades = TRADES.has(use);
  const frontage = f.frame?.every ?? (use === 'home' ? 7 : SHOP_FRONT);
  const homes =
    use === 'home' ? Math.max(1, Math.floor(sides[0].bays / unitOf(sides[0].bays, sides[0].bay, frontage))) : 1;
  const whole = { rows: 1, front: homes, middle: 1, back: homes };
  const civic = use === 'blank' ? 'none' : use === 'home' || trades ? (doorRoll < 0.5 ? 'low' : 'high') : 'middle';
  /** @type {Plan} */
  const plan = {
    ...((trades && shopsIn(sides, floors, frontage)) || whole),
    rooms: trades ? (lots.trade ? 1 : MOST_SHOPS) : 0,
    doors: civic,
    flats: null,
    court: Math.floor(doorRoll * sides[2].bays),
  };
  if (trades && floors > 1) plan.flats = flatsIn({ sides, plan, use });

  const bay = Math.min(...sides.map((s) => s.bay));
  /** @type {Rhythm} */
  const rhythm = choose({ even: 0.5, pairs: 0.3, middle: 0.2 }, roll());
  const [w0, h0] = PROPORTIONS[f.window](pitch, storey, f.glass, roll());
  const ribbon = f.window === 'strip' || f.window === 'curtain' || f.window === 'factory';
  const room = bay * (ribbon ? 0.96 : rhythm === 'middle' ? 0.6 : rhythm === 'pairs' ? 0.66 : 0.8);
  const height = Math.min(h0, storey - (f.window === 'curtain' ? 0.35 : 0.85));
  const sill = f.window === 'curtain' ? 0.12 : clamp(storey - height - 0.42 - roll() * 0.12, 0.3, 1);

  const later = roll();
  const raised = floors > 2 && floors < 9 && later < 0.16;
  const repainted = later > 0.16 && later < 0.4;
  /** @type {Wall} */
  const topWall = raised ? among(ADDITIONS[f.wall] ?? METAL, roll()) : f.wall;
  /** @type {Wall} */
  const baseWall = f.base && roll() < 0.85 ? choose(f.base, roll()) : repainted ? 'render' : f.wall;
  const wall = among(f.colours, roll());
  const masonry = f.wall === 'brick' || f.wall === 'stone' || f.wall === 'tile';
  const head = clamp(ground - 1.05, 2.2, 3.1);
  const storefront = use === 'shop' || use === 'food' || use === 'late';
  const chimney = has('chimney');
  const tank = has('tank');
  const hut = kind === 'flat' && floors > 3 && roll() < 0.7;
  const lean = roll() < 0.5 ? -1 : 1;
  const along = (roll() - 0.5) * 0.6;
  const blindSide = roll() < 0.6 ? 0 : 2;

  return {
    seed,
    use,
    width,
    depth,
    forward,
    pier,
    floors,
    plinth,
    ground,
    storey,
    eaves,
    roof: { kind, rise, overhang, lean, teeth: clamp(Math.round(width / 4.5), 1, 3), roofing },
    topper: chimney
      ? { x: along * width, z: kind === 'gable' ? 0 : depth * 0.2, width: 0.9, depth: 0.6, height: 1.3, masonry: true }
      : hut || tank
        ? {
            x: along * width * 0.8,
            z: depth * 0.16,
            width: tank ? 2.2 : 3.2,
            depth: tank ? 2.2 : 2.6,
            height: tank ? 3.1 : 2.4,
            masonry: false,
          }
        : { x: 0, z: 0, width: 0, depth: 0, height: 0, masonry: false },
    sides,
    plan,
    window: {
      kind: f.window,
      width: Math.min(w0, room),
      height,
      sill,
      rhythm: ribbon ? 'even' : rhythm,
      bars: Math.floor(roll() * 4),
    },
    door: { width: Math.min(bay * 0.8, 0.95 + roll() * 0.2), height: 2.15 + roll() * 0.2 },
    shop: {
      riser: 0.3 + roll() * 0.4,
      head,
      band: Math.min(ground - 0.2, head + 0.75),
      awning: storefront && roll() < (f.has.awning ?? 0.35),
    },
    blind:
      roll() < f.wear * 0.7
        ? {
            side: blindSide,
            bay: Math.floor(roll() * sides[blindSide].bays),
            storey: 1 + Math.floor(roll() * (floors - 1)),
          }
        : { side: 0, bay: 0, storey: 0 },
    ribs: { kind: f.frame?.ribs ?? 'none', bays: f.frame ? unitOf(sides[0].bays, sides[0].bay, f.frame.every) : 0 },
    walls: { body: f.wall, base: baseWall, top: topWall },
    colours: {
      wall,
      trim: roll() < 0.45 ? f.trim : among(f.trims ?? [f.trim], roll()),
      door: among(DOORS, roll()),
      roof: roofColour,
      base: baseWall === f.wall ? wall : among(SKINS[baseWall], roll()),
      top: raised ? among(SKINS[topWall], roll()) : wall,
    },
    detail: {
      lintel: among(LINTELS, roll()),
      cap: cornice ? among(CAPS, 0.25 + roll() * 0.75) : among(CAPS, roll() * 0.5),
      quoins: roll() < 0.3 ? masonry : f.frame?.ribs === 'porch',
      courses: masonry && roll() < 0.4,
      patch: roll() < 0.08 + f.wear * 0.25,
      attic: kind === 'facing' && rise > 2,
      party: choose(
        { none: 0.38, sign: 0.2, mural: f.has.mural ?? 0.06, ivy: 0.05 + (f.has.ivy ?? 0), scar: 0.22 },
        roll(),
      ),
    },
    wear: clamp(f.wear * (0.6 + roll() * 0.8), 0, 1),
  };
}

/**
 * @param {Layout} b
 * @returns {string}
 */
export function signature(b) {
  const { window: w, roof, colours: c, detail: d, sides } = b;
  return [
    c.wall,
    c.trim,
    c.door,
    c.roof,
    c.base,
    c.top,
    roof.kind,
    roof.roofing,
    Math.round(roof.rise * 2),
    sides[0].bays,
    b.plan.front,
    b.plan.doors,
    b.plan.flats?.side,
    w.rhythm,
    w.bars,
    Math.round((w.height / w.width) * 4),
    d.lintel,
    d.cap,
    d.quoins,
    d.courses,
    d.patch,
    b.walls.base,
    b.walls.top,
    b.blind.storey,
  ].join();
}

/**
 * @param {Layout} b
 * @param {Side} side
 * @param {number} bay
 * @returns {{ u: number, width: number }}
 */
function windowIn(b, side, bay) {
  const { rhythm } = b.window;
  const scale = side.face === 'court' ? COURT_SCALE : 1;
  const lone = bay === side.bays - 1 && side.bays % 2 === 1;
  const shift = rhythm === 'pairs' && !lone ? (bay % 2 ? -PAIR_SHIFT : PAIR_SHIFT) * side.bay : 0;
  const wide = rhythm === 'middle' && side.bays % 2 === 1 && bay === (side.bays - 1) / 2 ? MIDDLE_WIDTH : 1;
  return { u: side.margin + (bay + 0.5) * side.bay + shift, width: b.window.width * scale * wide };
}

/**
 * @param {Layout} b
 * @param {number} s
 * @returns {Opening[]}
 */
function groundOpenings(b, s) {
  const side = b.sides[s];
  if (side.face === 'party' || (b.use === 'blank' && side.face === 'front')) return [];
  const units = unitsOf(b, s);
  const scale = side.face === 'court' ? COURT_SCALE : 1;
  const { head, riser } = b.shop;
  const middle = (/** @type {number} */ k) => side.margin + (k + 0.5) * side.bay;
  /** @type {Opening[]} */
  const out = [];
  if (b.use === 'home' || side.face === 'court') {
    for (let k = 0; k < side.bays; k++) {
      const { u, width } = windowIn(b, side, k);
      const isDoor = units.some((unit) => Math.abs(unit.door - middle(k)) < 0.01);
      const y = b.ground - b.storey + b.window.sill;
      out.push(
        isDoor
          ? { kind: 'door', u: middle(k), y: b.plinth, width: b.door.width, height: b.door.height }
          : { kind: 'window', u, y, width, height: b.window.height * scale },
      );
    }
    return out;
  }
  if (b.use === 'station')
    return Array.from({ length: side.bays }, (_, k) => ({
      kind: 'portal',
      u: middle(k),
      y: 0,
      width: side.bay - 0.44,
      height: head,
    }));
  if (b.use === 'workshop') {
    const [{ from, to, door }] = units;
    const light = { y: WORKSHOP_SILL, height: head - WORKSHOP_SILL };
    const gate = door < 0 ? 0 : Math.min(3.2, (to - from - 0.44) * 0.6);
    if (gate) out.push({ kind: 'gate', u: door, y: 0, width: gate, height: head });
    for (let k = 0; k < side.bays; k++)
      if (!gate || Math.abs(middle(k) - door) > gate / 2 + side.bay * 0.36 + 0.18)
        out.push({ kind: 'window', u: middle(k), width: side.bay * 0.72, ...light });
    return out;
  }
  const { flats } = b.plan;
  const stair = flats?.side === s ? middle(REVERSED[s] ? side.bays - 1 - flats.bay : flats.bay) : -9;
  if (stair > 0) out.push({ kind: 'door', u: stair, y: b.plinth, width: b.door.width, height: b.door.height });
  for (const { shop, from, to, door, bays } of units) {
    if (b.plan.rooms && rankOf(b, shop) >= b.plan.rooms) {
      for (let k = bays[0]; k < bays[1]; k++) {
        const { u, width } = windowIn(b, side, REVERSED[s] ? side.bays - 1 - k : k);
        const near = (/** @type {number} */ v) => Math.abs(v - middle(REVERSED[s] ? side.bays - 1 - k : k)) < 0.01;
        if (near(door) && rankOf(b, shop) === b.plan.rooms)
          out.push({ kind: 'door', u: door, y: b.plinth, width: b.door.width, height: b.door.height });
        else if (!near(stair))
          out.push({ kind: 'window', u, y: b.ground - b.storey + b.window.sill, width, height: b.window.height });
      }
      continue;
    }
    const split = stair > from && stair < to;
    const pieces = split
      ? [
          [from, stair - side.bay / 2],
          [stair + side.bay / 2, to],
        ]
      : [[from, to]];
    for (const [start, end] of pieces)
      if (end - start > 0.6)
        out.push({
          kind: 'shopfront',
          u: (start + end) / 2,
          y: riser,
          width: end - start - 0.56,
          height: head - riser,
          shop,
        });
    if (door >= 0) out.push({ kind: 'door', u: door, y: b.plinth, width: b.door.width, height: head - 0.12, shop });
  }
  return out;
}

/**
 * @param {Layout} b
 * @param {number} s
 * @returns {Opening[]}
 */
export function openings(b, s) {
  const side = b.sides[s];
  if (side.face === 'party') return [];
  const out = groundOpenings(b, s);
  const scale = side.face === 'court' ? COURT_SCALE : 1;
  for (let storey = 1; storey < b.floors; storey++)
    for (let bay = 0; bay < side.bays; bay++) {
      const floor = b.ground + (storey - 1) * b.storey;
      if (side.loggia && bay % side.loggia < side.loggia - 1) {
        out.push({
          kind: 'loggia',
          u: side.margin + (bay + 0.5) * side.bay,
          y: floor,
          width: side.bay,
          height: b.storey,
        });
        continue;
      }
      const { u, width } = windowIn(b, side, bay);
      const blind = b.blind.side === s && b.blind.storey === storey && b.blind.bay === bay;
      out.push({
        kind: blind ? 'blind' : 'window',
        u,
        y: floor + b.window.sill,
        width,
        height: b.window.height * scale,
      });
    }
  if (b.detail.attic && s === 0)
    out.push({ kind: 'attic', u: side.width / 2, y: b.eaves + 0.3, width: 0.85, height: 1.15 });
  return out;
}

/**
 * @param {Layout} b
 * @returns {Fascia[]}
 */
export function fasciasOf(b) {
  if (!TRADES.has(b.use) && b.use !== 'shared' && b.use !== 'workshop') return [];
  const { head, band } = b.shop;
  return b.sides.flatMap(({ face }, side) => {
    if (face !== 'front') return [];
    if (b.use === 'workshop') {
      const [{ door, from, to }] = unitsOf(b, side);
      const u = door < 0 ? (from + to) / 2 : door;
      const width = Math.min(6, (Math.min(u - from, to - u) - 0.2) * 2);
      const y = head + 0.34;
      return [{ side, rank: 0, u, y, width, height: Math.min(0.62, b.ground - y - 0.12) }];
    }
    return groundOpenings(b, side).flatMap(({ kind, u, width, shop = 0 }) => {
      const rank = rankOf(b, shop);
      const wide = width + 0.56 - FASCIA * 2;
      return kind === 'shopfront' && wide > 1.2
        ? [{ side, rank, u, y: head + 0.12, width: wide, height: band - head - 0.2 }]
        : [];
    });
  });
}

/**
 * @param {Pick<Lots, 'x' | 'z' | 'sin' | 'cos'>} lots
 * @param {number} i
 * @param {Layout} b
 * @param {number} side
 * @param {number} u
 * @param {number} out
 * @returns {{ x: number, z: number, nx: number, nz: number }}
 */
export function pointOn(lots, i, b, side, u, out) {
  const along = (u - b.sides[side].width / 2) * (REVERSED[side] ? -1 : 1);
  const facing = side === 0 || side === 3 ? -1 : 1;
  const away = facing * (b.sides[(side + 1) % 4].width / 2 + out);
  const [lx, lz] = side % 2 ? [away, along] : [along, away];
  const [nx, nz] = side % 2 ? [facing, 0] : [0, facing];
  const [sin, cos] = [lots.sin[i], lots.cos[i]];
  return {
    x: lots.x[i] + lx * cos - lz * sin,
    z: lots.z[i] + lx * sin + lz * cos,
    nx: nx * cos - nz * sin,
    nz: nx * sin + nz * cos,
  };
}

export const RULES = { FASCIA, PAIR_SHIFT, MIDDLE_WIDTH, COURT_SCALE, WORKSHOP_SILL };
