import steps from "../inside/steps.json" with { type: "json" };
import stands from "./stands.json" with { type: "json" };
import halls from "../transit/halls.json" with { type: "json" };
import { footprint, inside, offWall, type Row } from "../shell/owner.ts";

interface Site {
  rows: Row[];
  box: [x0: number, y0: number, x1: number, y1: number];
}
const EDGE = 1.2,
  sites = new Map<number, Site>(),
  empty: ReadonlySet<number> = new Set([...halls, ...steps, ...stands.map(({ id }) => id)]);
/** Station houses of the map that platforms stand for, and steps and market stands that the map calls a house: they are not drawn as one, so they hold nobody off either. */
export const isEmpty = (own: number): boolean => empty.has(own);
export const siteOf = (rows: Row[]): Site => {
  const xs = rows.flatMap((r) => [r[0], r[2]]),
    ys = rows.flatMap((r) => [r[1], r[3]]);
  return { rows, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
};
export const covers = ({ rows, box: [x0, y0, x1, y1] }: Site, x: number, y: number): boolean =>
  x > x0 - EDGE &&
  y > y0 - EDGE &&
  x < x1 + EDGE &&
  y < y1 + EDGE &&
  (inside(rows, x, y) || rows.some((r) => offWall(r, x, y) < EDGE));
/** Remembers where those of a block stood: its walls name them. */
export const recall = (own: readonly number[], walls: Float32Array): void =>
  own.forEach((id, b) => {
    if (!empty.has(id)) return;
    const rows = footprint(walls, b);
    if (rows.length) sites.set(id, siteOf(rows));
  });
export const emptied = (x: number, y: number): boolean => {
  for (const s of sites.values()) if (covers(s, x, y)) return true;
  return false;
};
