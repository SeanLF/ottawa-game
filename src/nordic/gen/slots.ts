import table from './data/slots.json' with { type: 'json' };
import type { Layout } from './js/facade.js';
import { STONES, RUBBLE } from './style.ts';

export type Slot = keyof typeof table;
export type Colour = readonly [number, number, number];
type Wall = Layout['walls']['body'];
type Roofing = Layout['roof']['roofing'];
export const WHITE: Colour = [1, 1, 1];
type Planks = { readonly tile: number; readonly seams: readonly number[] };
export const PLANKS: Readonly<Record<string, Planks>> = {
  painted_wood: table.painted_wood,
  shop_wood: table.shop_wood,
  timber: table.timber,
};
export const GRAINED: ReadonlySet<string> = new Set(['larch'] satisfies Slot[]);
export const STONE = '#9c9586';
const LIGHTEST = 0.42;
const REDDEST = { from: 2.2, share: 0.1 };
const LIMESTONE = new Set<Slot>(['limestone_ashlar', 'limestone_rubble', 'cut_stone', 'rock_face']);
const GREYER = 0.2;
const PATINA = 0.7;
const LATER = new Set<Wall>(['clapboard', 'board', 'metal', 'glass']);
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toScreen = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const bytes = (hex: string) => [1, 3, 5].map((k) => Number.parseInt(hex.slice(k, k + 2), 16));
export function colour(hex: string): Colour {
  const [r, g, b] = bytes(hex).map((v) => toLinear(v / 255));
  return [r, g, b];
}
const MORTAR = colour('#ad8450');
export const shaded = ([r, g, b]: Colour, by: number): Colour => [r * by, g * by, b * by];
export const mixed = (a: Colour, b: Colour, t: number): Colour => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export function hexOf(tint: Colour): string {
  return `#${tint
    .map((v) =>
      Math.round(toScreen(Math.min(1, v)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
export const lightOf = ([r, g, b]: Colour) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export function fired(brick: Colour): Colour {
  const [r, g] = brick;
  if (r / g < REDDEST.from) return brick;
  const goal = REDDEST.from + (r / g - REDDEST.from) * REDDEST.share;
  const mortar = shaded(MORTAR, lightOf(brick) / lightOf(MORTAR));
  return mixed(brick, mortar, (goal * g - r) / (mortar[0] - r - goal * (mortar[1] - g)));
}
function hewn(stone: Colour): Colour {
  const light = lightOf(stone);
  return mixed(stone, [light, light, light], GREYER);
}
function rained(copper: Colour): Colour {
  const old = colour(table.copper_green.plain);
  return mixed(copper, shaded(old, lightOf(copper) / lightOf(old)), PATINA);
}
function seasoned(slot: Slot, wanted: Colour): Colour {
  if (slot.startsWith('brick_')) return fired(wanted);
  if (slot === 'copper_green') return rained(wanted);
  return LIMESTONE.has(slot) ? hewn(wanted) : wanted;
}
export function tintOf(slot: Slot, hex: string): Colour {
  const plain = colour(table[slot].plain);
  const wanted = colour(hex);
  const own = seasoned(slot, wanted);
  const shares = own.map((v, k) => v / plain[k]);
  const [r, g, b] = shares.map((v) => v / Math.max(1, ...shares));
  return [r, g, b];
}
function weathered(hex: string): string {
  const [stone, worn] = [colour(hex), colour(STONE)];
  const most = Math.max(...stone);
  return hexOf(mixed(shaded(stone, Math.min(1, LIGHTEST / most)), worn, 0.35));
}
export function settled(b: Layout): Layout {
  const { walls, colours } = b;
  const later = LATER.has(walls.top);
  const calm = hexOf(mixed(colour(colours.top), colour(colours.wall), 0.6));
  return {
    ...b,
    walls: { ...walls, top: later ? walls.top : walls.body },
    colours: {
      ...colours,
      top: later ? calm : colours.wall,
      trim: trimSlot(colours.trim) === 'cut_stone' ? weathered(colours.trim) : colours.trim,
    },
  };
}
export function trimSlot(hex: string): 'cut_stone' | 'painted_wood' {
  if (STONES.has(hex)) return 'cut_stone';
  const parts = bytes(hex);
  const [most, least] = [Math.max(...parts), Math.min(...parts)];
  return most > 0x88 && (most - least) / most < 0.35 ? 'cut_stone' : 'painted_wood';
}
const SANDSTONE = '#d6b67c';
export const surroundOf = (trim: string) => tintOf('cut_stone', trimSlot(trim) === 'cut_stone' ? trim : SANDSTONE);
function brickSlot(hex: string): Slot {
  const [r, g] = bytes(hex);
  const warmth = (r - g) / r;
  if (warmth >= 0.36) return 'brick_red';
  return warmth < 0.27 && r >= 0x90 ? 'brick_buff' : 'brick_brown';
}
const WALL_SLOT: Record<Exclude<Wall, 'brick' | 'stone'>, Slot> = {
  clapboard: 'clapboard',
  board: 'clapboard',
  timber: 'timber',
  tile: 'tiled_wall',
  render: 'stucco',
  concrete: 'concrete',
  metal: 'metal_corrugated',
  glass: 'painted_metal',
};
export function wallSlot(wall: Wall, hex: string, fabric: string): Slot {
  if (wall === 'brick') return brickSlot(hex);
  if (wall === 'stone') return RUBBLE.has(fabric) ? 'limestone_rubble' : 'limestone_ashlar';
  return WALL_SLOT[wall];
}
const FIREWALL = '#a08d6c';
export const fireSkin = (slot: Slot, tint: Colour): { slot: Slot; tint: Colour } =>
  slot === 'stucco' || slot === 'clapboard'
    ? { slot: 'limestone_rubble', tint: tintOf('limestone_rubble', FIREWALL) }
    : { slot, tint };
export const ROOF_SLOT: Record<Roofing, Slot> = {
  gravel: 'gravel_roof',
  garden: 'green_roof',
  seam: 'metal_seam',
  slate: 'slate',
  plates: 'metal_seam',
  corrugated: 'metal_corrugated',
  copper: 'copper_green',
};
