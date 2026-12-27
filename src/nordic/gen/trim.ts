import type { Slot } from './slots.ts';
import type { Site, Hole } from './site.ts';
import type { Spot } from './mesh.ts';
import { trimSlot, hexOf, tintOf, shaded, STONE, colour } from './slots.ts';
import type { LintelKind } from './trim-pieces.ts';
import type { Roof } from './roof.ts';
import { underCornice } from './cornice.ts';
import { QUOINS } from './trim-pieces.ts';
import type { Unit } from './chain.ts';
import { fitted } from './kit.ts';

const WOODEN = new Set<Slot>(['clapboard', 'timber', 'metal_corrugated', 'painted_metal']);
const RIBBON = new Set(['strip', 'curtain', 'factory', 'slit']);
const BRICKWORK = new Set<LintelKind>(['soldier', 'arch']);
const PIPE = 0.16;
const FRAME = 0.7;
const [CASING, SLIM] = [0.18, 0.3];
const BETWEEN = 0.1;
const isFront = ({ b, side }: Site, turn: number) => b.sides[(side + turn) % 4].face === 'front';
const stoneOf = ({ b }: Site) => tintOf('cut_stone', trimSlot(b.colours.trim) === 'cut_stone' ? b.colours.trim : STONE);
export const isWooden = (slot: Slot) => WOODEN.has(slot);
export function addHead(site: Site, u: number, [low, top]: Spot, w: number): Partial<Hole> {
  const { b, kit, put, wallAt } = site;
  const works = b.use === 'workshop' && top < b.ground;
  if (works || b.style?.frame || RIBBON.has(b.window.kind)) return {};
  if (b.style && !b.style.shutters && b.style.surround !== 'none' && b.detail.lintel === 'flat') return {};
  const wall = wallAt(low);
  const slot = trimSlot(b.colours.trim);
  if (isWooden(wall.slot)) {
    put(kit.casing(w, top - low), [u, low, 0], hexOf(tintOf('shop_wood', b.colours.trim)));
    return { deep: 0 };
  }
  const kind = b.detail.lintel;
  if (BRICKWORK.has(kind)) put(kit.lintel(kind, w, wall.slot), [u, top, 0], hexOf(shaded(wall.tint, 0.88)));
  else put(kit.lintel(kind, w, slot), [u, top, 0], hexOf(tintOf(slot, b.colours.trim)));
  return { top: false };
}
export function addCourses(site: Site) {
  const { b, side, mesh, frame } = site;
  const { width, face, loggia } = b.sides[side];
  if (face !== 'front' || loggia) return;
  const ledge = b.style?.top ? [b.floors - 2] : [];
  const first = b.style ? b.style.courses === 'first' : b.walls.base !== b.walls.body;
  const levels = b.detail.courses ? b.floors - 1 : first ? 1 : 0;
  const [low, high] = [isFront(site, 1), isFront(site, 3)];
  const slot = b.style?.band ? 'brick_buff' : 'cut_stone';
  const tint = b.style?.band ? tintOf(slot, b.style.band) : stoneOf(site);
  const courses = [...Array(Math.min(levels, b.floors - 1)).keys()];
  for (const k of new Set([...courses, ...ledge])) {
    const y = b.ground + k * b.storey;
    mesh.extrude(
      slot,
      tint,
      frame,
      [
        [0, y - 0.09],
        [0.045, y - 0.075],
        [0.045, y + 0.05],
        [0, y + 0.09],
      ],
      [0, width],
      `${low ? '' : 'l'}${high ? '' : 'r'}`,
      [low ? 1 : 0, high ? 1 : 0],
    );
  }
}
export function addQuoins(site: Site, roof: Roof, holes: Hole[]) {
  const { b, side, kit, put, street } = site;
  const { width, face, loggia } = b.sides[side];
  if (!b.detail.quoins || face !== 'front' || loggia || width < 3) return;
  const foot = b.use === 'home' ? Math.min(street(0, 0.1), street(width, 0.1)) + 0.02 : b.ground + BETWEEN;
  const high = underCornice(site, roof);
  const tall = QUOINS.rows * QUOINS.row;
  const count = Math.max(1, Math.round((high - foot) / tall));
  const step = (high - foot) / count;
  if (step < tall * 0.5) return;
  const tint = hexOf(stoneOf(site));
  for (let k = 0; k < count; k++)
    for (const [hand, turn, edge, way] of [
      ['low', 1, 0, 1],
      ['high', 3, width, -1],
    ] as const) {
      const y = foot + k * step;
      const beside = holes.filter((hole) => hole.y[0] < y + step && hole.y[1] > y);
      const free = Math.min(...beside.map((hole) => (way > 0 ? hole.u[0] : width - hole.u[1]))) - CASING;
      const share = Math.min(1, free / QUOINS.long);
      if (share < SLIM) continue;
      const u = edge + way * QUOINS.proud * ((isFront(site, turn) ? 0 : 1) - (1 - share));
      put(kit.quoins(hand), [u, y, 0], tint, { scale: [share, step / tall, 1] });
    }
}
export function addDownpipe(site: Site, roof: Roof, units: Unit[]) {
  const { b, side, kit, put, street, fittings } = site;
  const { width } = b.sides[side];
  if (side || b.style?.jut || width < 3 || !fittings.downpipe) return;
  const [low, high] = [isFront(site, 1), isFront(site, 3)];
  const doors = units.filter((unit) => unit.side === side && unit.kind === 'stairs');
  const ends = [...(high ? [] : [width - PIPE]), ...(low ? [] : [PIPE])];
  const u = ends.find((at) => doors.every((door) => Math.abs(at - door.u) > FRAME * door.wide + PIPE / 2));
  if (u === undefined) return;
  const foot = street(u, 0.1);
  const top = roof.slopes.includes(side) ? underCornice(site, roof) + 0.3 : underCornice(site, roof);
  const [h, sy] = fitted(top - foot, 1);
  put(kit.downpipe(h), [u, foot, 0], hexOf(shaded(colour(b.colours.trim), 0.7)), { scale: [1, sy, 1] });
}
