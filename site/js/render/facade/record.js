import { attribute, float, uint, varying, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import {
  CAPS,
  DOORS_AT,
  FACES,
  LINTELS,
  layoutOf,
  PARTIES,
  RHYTHMS,
  RIBS,
  ROOFINGS,
  ROOFS,
  USES,
  WALLS,
  WINDOWS,
} from '../../core/facade.js';
import { packLooks, toneOf } from './looks.js';

const sideFields = (name, bits, read) => [0, 1, 2, 3].map((s) => [`${name}${s}`, bits, (b) => read(b.sides[s])]);
const hexes = new Map();
const rgb24 = (hex) => {
  if (!hexes.has(hex)) hexes.set(hex, Number.parseInt(hex.slice(1), 16));
  return hexes.get(hex);
};
const colour = (name) => [`${name}Colour`, 24, (b) => rgb24(b.colours[name])];
const index = (list, read) => {
  const at = new Map(list.map((name, i) => [name, i]));
  return (b) => at.get(read(b));
};

const FIELDS = [
  ['looks', 32, (b, shops) => packLooks(shops, b.seed)],
  ['tone', 4, (b) => toneOf(b.seed)],
  ...['wall', 'trim', 'door', 'roof', 'base', 'top'].map(colour),
  ['shopHead', 9, (b) => b.shop.head * 100],
  ['shopBand', 9, (b) => b.shop.band * 100],
  ['doorWidth', 8, (b) => b.door.width * 100],
  ['doorHeight', 8, (b) => b.door.height * 100],
  ['wear', 8, (b) => b.wear * 255],
  ['topperX', 8, (b) => b.topper.x * 4 + 128],
  ['topperZ', 8, (b) => b.topper.z * 4 + 128],
  ['plinth', 7, (b) => b.plinth * 100],
  ['riser', 7, (b) => b.shop.riser * 100],
  ...sideFields('bays', 6, (s) => s.bays),
  ['courtDoor', 6, (b) => b.plan.court],
  ['flatBay', 6, (b) => b.plan.flats?.bay ?? 0],
  ['flatSide', 3, (b) => b.plan.flats?.side ?? 7],
  ['rows', 3, (b) => b.plan.rows],
  ['frontUnits', 4, (b) => b.plan.front],
  ['middleUnits', 2, (b) => b.plan.middle],
  ['backUnits', 4, (b) => b.plan.back],
  ['doorsAt', 2, index(DOORS_AT, (b) => b.plan.doors)],
  ['floors', 6, (b) => b.floors],
  ['blindBay', 6, (b) => b.blind.bay],
  ['blindStorey', 6, (b) => b.blind.storey],
  ['topperWidth', 6, (b) => b.topper.width * 10],
  ['topperDepth', 6, (b) => b.topper.depth * 10],
  ['topperHeight', 6, (b) => b.topper.height * 10],
  ['use', 4, index(USES, (b) => b.use)],
  ['bodyWall', 4, index(WALLS, (b) => b.walls.body)],
  ['baseWall', 4, index(WALLS, (b) => b.walls.base)],
  ['topWall', 4, index(WALLS, (b) => b.walls.top)],
  ['roofKind', 3, index(ROOFS, (b) => b.roof.kind)],
  ['roofing', 3, index(ROOFINGS, (b) => b.roof.roofing)],
  ['teeth', 3, (b) => b.roof.teeth],
  ['window', 3, index(WINDOWS, (b) => b.window.kind)],
  ['ribs', 3, index(RIBS, (b) => b.ribs.kind)],
  ['ribBays', 3, (b) => Math.min(7, b.ribs.bays)],
  ['party', 3, index(PARTIES, (b) => b.detail.party)],
  ...sideFields('face', 2, (s) => FACES.indexOf(s.face)),
  ...sideFields('loggia', 2, (s) => s.loggia),
  ['blindSide', 2, (b) => b.blind.side],
  ['rhythm', 2, index(RHYTHMS, (b) => b.window.rhythm)],
  ['bars', 2, (b) => b.window.bars],
  ['lintel', 2, index(LINTELS, (b) => b.detail.lintel)],
  ['cap', 2, index(CAPS, (b) => b.detail.cap)],
  ['lean', 1, (b) => (b.roof.lean > 0 ? 1 : 0)],
  ['awning', 1, (b) => (b.shop.awning ? 1 : 0)],
  ['quoins', 1, (b) => (b.detail.quoins ? 1 : 0)],
  ['courses', 1, (b) => (b.detail.courses ? 1 : 0)],
  ['patch', 1, (b) => (b.detail.patch ? 1 : 0)],
  ['attic', 1, (b) => (b.detail.attic ? 1 : 0)],
  ['raised', 1, (b) => (b.colours.top !== b.colours.wall ? 1 : 0)],
  ['masonryTopper', 1, (b) => (b.topper.masonry ? 1 : 0)],
];

const WORDS = 16;
const FLOATS = 16;
const slots = new Map();
const used = new Array(WORDS).fill(0);
for (const [name, bits] of FIELDS) {
  const word = used.findIndex((n) => n + bits <= 32);
  slots.set(name, { word, shift: used[word], bits });
  used[word] += bits;
}
const plan = FIELDS.map(([name, bits, read]) => ({ ...slots.get(name), most: 2 ** bits - 1, read }));

export function packLots({ lots, fabrics, trades, names }, from, n, cx, cz) {
  const floats = new Float32Array(n * FLOATS);
  const words = new Uint32Array(n * WORDS);
  let tallest = 0;
  for (let i = 0; i < n; i++) {
    const lot = from + i;
    const b = layoutOf(lots, lot, fabrics);
    const shops = names.tradesIn(lots, lot, b).map((t) => trades[t]);
    const o = i * FLOATS;
    floats[o] = lots.x[lot] - cx;
    floats[o + 1] = lots.z[lot] - cz;
    floats[o + 2] = lots.sin[lot];
    floats[o + 3] = lots.cos[lot];
    floats[o + 4] = b.width;
    floats[o + 5] = b.depth;
    floats[o + 6] = b.eaves;
    floats[o + 7] = b.roof.rise;
    floats[o + 8] = b.ground;
    floats[o + 9] = b.storey;
    floats[o + 10] = b.pier;
    floats[o + 11] = b.roof.overhang;
    floats[o + 12] = b.window.width;
    floats[o + 13] = b.window.height;
    floats[o + 14] = b.window.sill;
    floats[o + 15] = (b.seed % 65521) / 65521;
    tallest = Math.max(tallest, b.eaves + b.roof.rise);
    for (const { word, shift, most, read } of plan)
      words[i * WORDS + word] |= Math.max(0, Math.min(most, Math.round(read(b, shops)))) << shift;
  }
  return { floats, words, tallest };
}

export function recordAttributes(geometry, { floats, words }) {
  const F = new THREE.InstancedInterleavedBuffer(floats, FLOATS);
  const W = new THREE.InstancedInterleavedBuffer(words, WORDS);
  for (let k = 0; k < 4; k++) {
    geometry.setAttribute(`lotF${k}`, new THREE.InterleavedBufferAttribute(F, 4, k * 4));
    geometry.setAttribute(`lotW${k}`, new THREE.InterleavedBufferAttribute(W, 4, k * 4));
  }
}

const flat = (node, name) =>
  varying(node, name).setInterpolation(THREE.InterpolationSamplingType.FLAT, THREE.InterpolationSamplingMode.EITHER);
const PARTS = ['x', 'y', 'z', 'w'];
const FLOAT_NAMES = [
  ['x', 'z', 'sin', 'cos'],
  ['width', 'depth', 'eaves', 'rise'],
  ['ground', 'storey', 'pier', 'overhang'],
  ['holeWidth', 'holeHeight', 'sill', 'seed'],
];

function reader(wrap) {
  const F = FLOAT_NAMES.map((_, k) => wrap(attribute(`lotF${k}`, 'vec4'), `vLotF${k}`));
  const W = [0, 1, 2, 3].map((k) => wrap(attribute(`lotW${k}`, 'uvec4'), `vLotW${k}`));
  const field = (name) => {
    const { word, shift, bits } = slots.get(name);
    return W[word >> 2][PARTS[word % 4]].shiftRight(uint(shift)).bitAnd(uint(2 ** bits - 1));
  };
  const lot = {
    whole: field,
    num: (name, scale = 1) => float(field(name)).mul(scale),
    is: (name, list, value) => field(name).equal(uint(list.indexOf(value))),
    on: (name) => float(field(name)),
    colour(name) {
      const c = field(`${name}Colour`);
      const byte = (s) => float(c.shiftRight(uint(s)).bitAnd(uint(255))).div(255);
      return vec3(byte(16), byte(8), byte(0)).pow(2.2);
    },
  };
  FLOAT_NAMES.forEach((names, k) => {
    names.forEach((name, i) => {
      lot[name] = F[k][PARTS[i]];
    });
  });
  return lot;
}

export const inVertex = () => reader((node) => node);
export const inFragment = () => reader(flat);
