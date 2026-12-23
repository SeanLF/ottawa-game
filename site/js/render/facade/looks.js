import { float, int, mod, step, uint, uniformArray } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { MOST_SHOPS } from '../../core/facade.js';
import { chance } from '../../core/lots.js';
import { not } from './frame.js';

export const GOODS =
  'none bread cakes fruit meat fish cheese jars bottles glasses waiting mirrors barber washers cloth shoes tools bikes skis dresses books records guitars toys flowers plants chairs pots screens pets pictures desks weights parcels tables bar arcade papered digits'.split(
    ' ',
  );
export const BOARDS = [
  ['#1f3a34', '#e2cf96'],
  ['#d8cba9', '#3a2420'],
  ['#7c2c22', '#f0e2c0'],
  ['#22364c', '#e8dcc0'],
  ['#c99a35', '#2a211a'],
  ['#2a2a2c', '#d9b968'],
  ['#8fa893', '#23302a'],
  ['#e3dccb', '#8c2f22'],
  ['#5b2f45', '#f0d9c4'],
  ['#c2603a', '#fbeed2'],
  ['#4f7d86', '#f3ead2'],
  ['#e0d2a2', '#1f4a44'],
  ['#3f5a2c', '#efe3b8'],
  ['#d9a7a0', '#4a1f28'],
  ['#6a4a30', '#f1ddb0'],
  ['#cdd3cf', '#24425c'],
];
const PAINTS = [
  '#7a2a24',
  '#2f5a49',
  '#34536f',
  '#b8862f',
  '#1f5a5c',
  '#34383c',
  '#a5502f',
  '#d3c7a8',
  '#6a4260',
  '#5d7f93',
];

const BITS = 8;
const [KINDS, FACES_SALT, TONE] = [960, 970, 980];
const among = (list, u) => list[Math.floor(u * list.length)];

export const toneOf = (seed) => Math.floor(chance(seed, TONE) * BOARDS.length);
export const boardOf = (tone, rank) => (tone + rank * 5) % BOARDS.length;
const paintAt = (tone, rank) => (tone + rank * 3) % PAINTS.length;
export const paintOf = (b, rank) => (rank ? PAINTS[paintAt(toneOf(b.seed), rank)] : b.colours.door);
export const styleOf = (trade, seed, rank) => ({
  kind: among(trade.signs, chance(seed, KINDS + rank)),
  letters: among(trade.letters, chance(seed, FACES_SALT + rank)),
});

export function packLooks(trades, seed) {
  return trades.reduce((all, trade, rank) => {
    const boarded = styleOf(trade, seed, rank).kind === 'board' ? 64 : 0;
    const look = GOODS.indexOf(trade.goods) + boarded + (trade.awake ? 128 : 0);
    return all + look * 2 ** (rank * BITS);
  }, 0);
}

const linear = (hexes) => hexes.map((hex) => new THREE.Color(hex));

const lookOf = (lot, rank) =>
  lot
    .whole('looks')
    .shiftRight(uint(rank.min(3)).mul(uint(BITS)))
    .bitAnd(uint(255))
    .mul(uint(step(rank, MOST_SHOPS - 0.5)));

export const isTrading = (lot, rank) => step(0.5, float(lookOf(lot, rank)));

export function lookIn(lot, rank) {
  const look = lookOf(lot, rank).toVar();
  const tone = lot.num('tone');
  const boards = uniformArray(linear(BOARDS.map(([ground]) => ground)));
  const inks = uniformArray(linear(BOARDS.map(([, ink]) => ink)));
  const paints = uniformArray(linear(PAINTS));
  const board = int(mod(tone.add(rank.mul(5)), BOARDS.length));
  return {
    goods: look.bitAnd(uint(63)).toVar(),
    trading: step(0.5, float(look)).toVar(),
    boarded: float(look.shiftRight(uint(6)).bitAnd(uint(1))).toVar(),
    awake: float(look.shiftRight(uint(7))).toVar(),
    board: boards.element(board).toVar(),
    ink: inks.element(board).toVar(),
    paint: paints.element(int(mod(tone.add(rank.mul(3)), PAINTS.length))).toVar(),
    first: not(step(0.5, rank)),
  };
}
