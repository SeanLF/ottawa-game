import table from './data/timber.json' with { type: 'json' };
import type { House } from './style.ts';
import type { Stand } from './rooftop-plan.ts';
import { floorOf } from './roof.ts';
import type { Point } from './mesh.ts';
import { chance } from './js/lots.js';
import { LEAF } from './court-pieces.ts';
import trees from './data/trees.json' with { type: 'json' };

type CellKind = 'gallery' | 'winter' | 'window' | 'balcony' | 'stair';
export type Cell = {
  kind: CellKind;
  wear: number;
  patch: number | null;
  green: number[];
  seat: string | null;
  lamp: boolean;
  curtain: boolean;
};
const RHYTHMS = ['stacked', 'checker', 'steps'] as const;
const ROOFS = ['beds', 'glasshouse', 'pergola'] as const;
export type Timber = {
  boards: string;
  grey: string;
  honey: string;
  frame: string;
  rhythm: (typeof RHYTHMS)[number];
  open: number;
  glazed: number;
  mended: number;
  roof: (typeof ROOFS)[number];
  planted: boolean;
  calm: number;
  covered: number;
  bare: boolean;
  yard: Yard | null;
};
type Yard = { wide: number; deep: number };
export type Standing = {
  piece: string;
  u: number;
  out: number;
  up?: number;
  turn?: number;
  size?: number;
  tint?: string;
  kind?: 'things' | 'trees';
};
const { rules, boards, bases, sashes, changes: reasons } = table;
const BALCONIES = 0.4;
const CLOTHS = ['#7a2f28', '#2f4f43', '#d9cfb8', '#33475a', '#b07a33'];
const EDGE = 0.3;
export const PLANTS = [
  { mesh: 'geranium', count: 4, size: 0.95 },
  { mesh: 'zinnias', count: 4, size: 0.9 },
  { mesh: 'othonna_cerarioides_g', count: 2, size: 1 },
];
const CROPS = ['othonna_cerarioides_f', 'zinnias', 'othonna_cerarioides_e', 'geranium'];
export const columnsOf = (b: House, side: number) => Math.max(1, Math.round(b.sides[side].width / rules.cell));
export const isCovered = (b: House, side: number, column: number) => {
  const covered = b.style?.timber?.covered ?? 0;
  return side === 1 ? column < covered : side === 3 && column >= columnsOf(b, side) - covered;
};
export const cellAt = (side: number, column: number, floor: number) => `${side}/${column}/${floor}`;
export function cellsIn(b: House): Record<string, Cell> {
  const plan = b.style?.timber;
  if (!plan) return {};
  const fronts = [0, 1, 2, 3].filter((side) => b.sides[side].face === 'front');
  const longest = fronts.toSorted((p, q) => columnsOf(b, q) - columnsOf(b, p))[0];
  const cells: Record<string, Cell> = {};
  for (const side of fronts) {
    const columns = columnsOf(b, side);
    const atCorner = (c: number) =>
      fronts.includes(0) && ((side === 1 && c === columns - 1) || (side === 3 && c === 0));
    const stair = side === longest && columns > 2 && !plan.bare ? 1 : -1;
    for (let c = 0; c < columns; c++) {
      if (isCovered(b, side, c)) continue;
      for (let f = 1; f < b.floors; f++) {
        const roll = (salt: number) => chance(b.seed + side * 977 + c * 131 + f * 17, salt);
        const beat = { stacked: c, checker: c + f, steps: c + Math.floor(f / 2) }[plan.rhythm];
        const open = !atCorner(c) && (beat + plan.open) % 2 === 0;
        const kind: CellKind =
          f <= plan.calm
            ? 'window'
            : c === stair
              ? 'stair'
              : open
                ? roll(1) < plan.glazed
                  ? 'winter'
                  : 'gallery'
                : !atCorner(c) && roll(2) < BALCONIES
                  ? 'balcony'
                  : 'window';
        const outside = kind === 'gallery' || kind === 'balcony';
        const seat = (kind === 'gallery' || kind === 'winter') && roll(3) < 0.6;
        cells[cellAt(side, c, f)] = {
          kind,
          wear: f === b.floors - 1 ? 0.35 + 0.2 * roll(4) : 0.72 + 0.28 * roll(4),
          patch: roll(5) < plan.mended ? Math.floor(roll(6) * 3) : null,
          green:
            outside || kind === 'winter'
              ? [0, 1].flatMap((k) => (roll(7 + k) < 0.7 ? [Math.floor(roll(9 + k) * 3)] : []))
              : [],
          seat: seat ? CLOTHS[Math.floor(roll(11) * CLOTHS.length)] : null,
          lamp: kind === 'stair' || (kind !== 'window' && roll(12) < 0.45),
          curtain: roll(13) < 0.6,
        };
      }
    }
  }
  return cells;
}
const YARD = { wall: 0.42, tree: 1.95, clear: 0.25 };
export function yardOf(b: House): Standing[] {
  const yard = b.style?.timber?.yard;
  if (!yard) return [];
  const { wide, deep } = yard;
  const [mouth, wall] = [deep - 0.25, wide - YARD.wall];
  const under = { u: wide - YARD.tree, out: 3.4 };
  const crown = 2 * (YARD.tree - YARD.clear);
  return [
    { piece: 'timberGate', u: wide / 2, out: mouth },
    { piece: 'timberGateHead', u: wide / 2, out: mouth },
    { piece: 'timberHeron', u: -LEAF.wide - 0.03, out: deep + 0.12 },
    { piece: 'timberSquirrel', u: wide + 0.03, out: deep + 0.12 },
    { piece: 'pendant', u: wide / 2, out: mouth, up: 2.72 },
    { piece: 'timberTreeRing', ...under },
    { piece: 'maple_1', ...under, up: -0.05, size: crown / trees.maple_1.crown, turn: 40, kind: 'trees' },
    { piece: 'bench_plank', u: wall, out: under.out, turn: 90, kind: 'things' },
    { piece: 'fountain', u: wide - 0.3, out: 1.5, turn: 90, kind: 'things' },
    { piece: 'timberSign', u: wide, out: 4.9, up: 2.1, turn: 90 },
    { piece: 'pot_lavender', u: wide - 0.35, out: 0.55, size: 1.6 },
    { piece: 'geranium', u: 0.4, out: 0.45, size: 1.2 },
  ];
}
export function timberRoof(b: House, { roof, frame }: Timber): Stand[] {
  const { y } = floorOf(b);
  const [w, d] = [b.width / 2, b.depth / 2];
  const all: Stand[] = [];
  const stand = (piece: string, x: number, z: number, tint: string, turn = 0, up = 0) => {
    const at: Point = [w - x, y + up, -d - z];
    all.push({ piece, at, tint, turn });
  };
  for (const [side, long] of [b.width, b.depth, b.width, b.depth].entries()) {
    const count = Math.max(1, Math.round((long - 2 * EDGE) / rules.cell));
    const each = (long - 2 * EDGE) / count;
    for (let k = 0; k < count; k++) {
      const along = (k + 0.5) * each - long / 2 + EDGE;
      const [x, z] = [
        [along, EDGE - d],
        [w - EDGE, along],
        [along, d - EDGE],
        [EDGE - w, along],
      ][side];
      all.push({
        piece: 'timberRail',
        at: [w - x, y, -d - z],
        tint: frame,
        turn: side * 90,
        scale: [each / rules.cell, 1, 1],
      });
    }
  }
  const low = b.depth < 5;
  if (!low) stand('stairHut', w - 1.7, d - 1.9, '#8f938f');
  const roll = (salt: number) => chance(b.seed, 1100 + salt);
  const beds = low ? 1 : Math.max(2, Math.floor((b.depth - 3) / 2.4));
  for (let k = 0; k < beds; k++) {
    const z = -d + 1.5 + k * 2.4;
    stand('timberBed', -w + 1.5, z, frame);
    for (const [n, x] of [-0.7, -0.25, 0.2, 0.65].entries())
      stand(CROPS[(k + n) % CROPS.length], -w + 1.5 + x, z, '#ffffff', 360 * roll(k * 5 + n), 0.45);
  }
  if (low || roof !== 'glasshouse') {
    const [x, z] = low ? [w - 1, 0.4] : roof === 'beds' ? [w - 1.5, -d + 1.8] : [w - 3.9, -d + 0.9];
    stand('timberTub', x, z, '#ffffff');
    stand(`othonna_cerarioides_${roof === 'beds' ? 'b' : 'c'}`, x, z, '#ffffff', 360 * roll(60), 0.5);
  }
  if (low) return all;
  if (roof === 'glasshouse') stand('glasshouse', w - 2.1, -d + 1.1, '#efe4c8');
  if (roof === 'pergola') stand('timberPergola', w - 1.9, -d + 2, frame);
  if (roof !== 'glasshouse') {
    const cloth = () => CLOTHS[Math.floor(roll(70 + all.length) * CLOTHS.length)];
    stand('chair_muskoka', w - 2.4, -d + 2.6, cloth(), 200);
    stand('chair_muskoka', w - 1.2, -d + 2.9, cloth(), 160);
  }
  return all;
}
