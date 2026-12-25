import type { Raised } from "../raised";
import { type Blueprint, cornersOf, placed } from "./blueprint.ts";

type Site = Pick<Blueprint, "at" | "facing" | "street" | "approach">;
const CELL = 2, FIRST = 0.5, THIN = 0.01;
/** The height of one of its floors before the door over the street, at a place in the frame of the house. */
export const riseOf = ({ box: [x0, y0, x1, y1], up: [near, right, far] }: NonNullable<Site["approach"]>["floors"][number], x: number, y: number): number => near + (right - near) * (x - x0) / (x1 - x0) + (far - near) * (y - y0) / (y1 - y0);
/** The steps and terraces before the door of a house as floors of the city: they are drawn with the house, but the ground under them is flat. */
export const floorsOf = (h: Site): Raised[] => (h.approach?.floors ?? []).map((f) => {
  const { page, own } = placed(h), height = (x: number, y: number): number => h.street + riseOf(f, ...own(x, y)), ring = cornersOf(f.box).map(page), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), x = Math.floor(Math.min(...xs)) - 1, y = Math.floor(Math.min(...ys)) - 1, n = Math.ceil((Math.max(...xs) - x) / CELL) + 1, rows = Math.ceil((Math.max(...ys) - y) / CELL) + 1;
  return { low: true, rings: [[...ring, ring[0]].map(([a, b]) => [a, b, height(a, b), height(a, b)])], grid: { x, y, n, z: Array.from({ length: n * rows }, (_, k) => height(x + FIRST + CELL * (k % n), y + FIRST + CELL * Math.floor(k / n))) } };
});
/** What holds him beside those steps, in the form of the walls of the city. */
export const cheeksOf = (h: Site): number[] => { const { page } = placed(h); return (h.approach?.walls ?? []).flatMap(({ line: [ax, ay, bx, by], from, high }) => [...page([ax, ay]), ...page([bx, by]), THIN, high, h.street + from, -1]); };
