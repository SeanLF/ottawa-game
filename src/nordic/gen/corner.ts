import type { Opening } from './js/facade.js';

const PIER = 0.28;
const REACH = 1.4;
const BAY = 2.4;
const LEAST = 4;
const OFTEN = 3;
export type Flank = {
  side: number;
  width: number;
  margin: number;
  bay: number;
  windows: Opening[];
  doors: Opening[];
  front: Opening[];
  frontWidth: number;
  seed: number;
};
export function flankGround({ side, width, margin, bay, windows, doors, front, frontWidth, seed }: Flank): Opening[] {
  const off = (u: number) => (side === 1 ? width - u : u);
  const gap = ({ u, width: w }: Opening) => (side === 1 ? u : frontWidth - u) - w / 2;
  const shop = front.find((o) => o.kind === 'shopfront' && gap(o) < REACH);
  const turns = !!shop && width >= LEAST && seed % OFTEN > 0;
  const bays = Math.ceil((BAY - margin) / bay);
  const reach = margin + bays * bay;
  const span = turns ? (width - reach < 1.2 ? width : reach) : 0;
  const clear = (o: Opening) => off(o.u) - o.width / 2 > span;
  const door = doors.filter((o) => o.shop === undefined && clear(o)).toSorted((p, q) => off(p.u) - off(q.u))[0];
  const beside = (o: Opening) => !door || Math.abs(o.u - door.u) > (o.width + door.width) / 2;
  const rest: Opening[] = [...(door ? [door] : []), ...windows.filter((o) => clear(o) && beside(o))];
  if (!turns) return rest;
  const wide = span - PIER * 2;
  return [{ ...shop, u: side === 1 ? width - span / 2 : span / 2, width: wide }, ...rest];
}
