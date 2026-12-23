import { choose } from './lots.js';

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
 * @property {number} every
 * @property {number} door
 * @property {number} loggia
 */
/**
 * @typedef {object} Layout
 * @property {number} seed
 * @property {Use} use
 * @property {number} width
 * @property {number} depth
 * @property {number} setback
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
/** @typedef {{ kind: 'window' | 'blind' | 'door' | 'shopfront' | 'gate' | 'portal' | 'attic' | 'loggia', u: number, y: number, width: number, height: number }} Opening */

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
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {number} bays
 * @param {number} bay
 * @param {number} pitch
 */
const unitOf = (bays, bay, pitch) => clamp(Math.round(pitch / bay), 1, bays);

/**
 * @param {Use} use
 * @param {number} bays
 * @param {number} bay
 * @param {number} pitch
 * @param {number} u
 * @returns {[every: number, door: number]}
 */
function doorsOf(use, bays, bay, pitch, u) {
  if (use === 'blank') return [bays, -1];
  if (use === 'station') return [1, 0];
  if (use === 'lobby' || use === 'school' || use === 'workshop') return [bays, Math.floor(bays / 2)];
  const every = unitOf(bays, bay, pitch);
  return [every, u < 0.5 ? 0 : every - 1];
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
  const use = USES[lots.use[i]] ?? 'home';
  const setback = (roll() * 0.9 + (seed % 7) / 70) * 0.28;
  const width = Math.max(2, lots.l[i] - 0.02);
  const depth = Math.max(1.5, lots.d[i] - setback * 2);
  const floors = Math.max(1, lots.floors[i]);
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
    const [every, door] =
      faces[s] === 'party'
        ? [bays, -1]
        : faces[s] === 'court'
          ? [bays, Math.floor(doorRoll * bays)]
          : doorsOf(use, bays, bay, f.frame?.every ?? (use === 'home' ? 7 : 6), doorRoll);
    const corner = s > 0 && faces[s] === 'front' && (use === 'home' || use === 'workshop');
    sides.push({
      face: faces[s],
      width: w,
      margin,
      bays,
      bay,
      every,
      door: corner ? -1 : door,
      loggia: faces[s] === 'court' ? (loggias ? 2 + (seed % 2) : 0) : faces[s] === 'front' && loggias ? open : 0,
    });
  }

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
    setback,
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
    sides[0].door,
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
 * @param {Side} side
 * @returns {{ from: number, to: number, door: number }[]}
 */
export function unitsOf(side) {
  const count = Math.max(1, Math.floor(side.bays / side.every));
  return Array.from({ length: count }, (_, k) => ({
    from: side.margin + k * side.every * side.bay,
    to: side.margin + (k === count - 1 ? side.bays : (k + 1) * side.every) * side.bay,
    door: side.door < 0 ? -1 : side.margin + (k * side.every + side.door + 0.5) * side.bay,
  }));
}

/**
 * @param {Layout} b
 * @param {number} s
 * @returns {Opening[]}
 */
function groundOpenings(b, s) {
  const side = b.sides[s];
  if (side.face === 'party' || (b.use === 'blank' && side.face === 'front')) return [];
  const units = unitsOf(side);
  const scale = side.face === 'court' ? COURT_SCALE : 1;
  /** @type {Opening[]} */
  const out = [];
  if (b.use === 'home' || side.face === 'court') {
    for (let k = 0; k < side.bays; k++) {
      const { u, width } = windowIn(b, side, k);
      const middle = side.margin + (k + 0.5) * side.bay;
      const isDoor = units.some((unit) => Math.abs(unit.door - middle) < 0.01);
      const y = b.ground - b.storey + b.window.sill;
      out.push(
        isDoor
          ? { kind: 'door', u: middle, y: b.plinth, width: b.door.width, height: b.door.height }
          : { kind: 'window', u, y, width, height: b.window.height * scale },
      );
    }
    return out;
  }
  for (const unit of units) {
    const u = (unit.from + unit.to) / 2;
    const whole = unit.to - unit.from;
    const width = whole - 0.44;
    if (b.use === 'station') out.push({ kind: 'portal', u, y: 0, width, height: b.shop.head });
    else if (b.use === 'workshop') {
      const gate = side.door < 0 ? 0 : Math.min(3.2, width * 0.6);
      const light = { y: WORKSHOP_SILL, height: b.shop.head - WORKSHOP_SILL };
      const rest = (width - gate) / 2;
      if (gate) out.push({ kind: 'gate', u, y: 0, width: gate, height: b.shop.head });
      if (!gate) out.push({ kind: 'window', u, width: width * 0.8, ...light });
      else if (rest > 1.2)
        for (const way of [-1, 1])
          out.push({ kind: 'window', u: u + (way * (gate + rest)) / 2, width: rest - 0.5, ...light });
    } else {
      out.push({ kind: 'shopfront', u, y: b.shop.riser, width: whole - 0.56, height: b.shop.head - b.shop.riser });
      if (unit.door >= 0)
        out.push({ kind: 'door', u: unit.door, y: b.plinth, width: b.door.width, height: b.shop.head - 0.12 });
    }
  }
  return out.filter((o) => o.width > 0);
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

export const RULES = { FASCIA, PAIR_SHIFT, MIDDLE_WIDTH, COURT_SCALE, WORKSHOP_SILL };
