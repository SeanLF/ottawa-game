import type { Front } from "../shelter";
import type { Field } from "./field.ts";

export interface Eye {
  x: number;
  y: number;
  look: number;
}
export interface Lair {
  x: number;
  y: number;
  far: number;
  from: "door" | "corner" | "behind";
}
const CONE = 0.5,
  CLOSE = 9,
  THICK = 3,
  TRIES = 60,
  OUT = 0.9,
  TURN = Math.PI * 2;
/** Whether a house stands between him and a place; a fence or a post hides nobody. */
export const hidden = (map: Pick<Field, "open">, { x, y }: Eye, px: number, py: number): boolean => {
  const long = Math.hypot(px - x, py - y),
    n = Math.ceil(long);
  let row = 0;
  for (let k = 1; k < n; k += 1) {
    row = map.open(x + ((px - x) * k) / n, y + ((py - y) * k) / n) ? 0 : row + 1;
    if (row >= THICK) return true;
  }
  return false;
};
/** Whether he would see somebody turn up there. */
export const sees = (map: Pick<Field, "open">, eye: Eye, px: number, py: number): boolean => {
  const dx = px - eye.x,
    dy = py - eye.y,
    long = Math.hypot(dx, dy);
  return (long < CLOSE || dx * Math.cos(eye.look) + dy * Math.sin(eye.look) > CONE * long) && !hidden(map, eye, px, py);
};
const apart = (a: number, b: number): number => {
  const d = Math.abs(a - b) % TURN;
  return Math.min(d, TURN - d) / Math.PI;
};
/** Where the next one comes from: a shop door, round a corner or behind his back, never before his eyes, and from another side than the last few did. `lot` gives numbers from 0 to 1. */
export const lair = (
  map: Field,
  eye: Eye,
  fronts: Iterable<Front>,
  [least, most]: readonly [number, number],
  lately: readonly number[],
  lot: () => number,
  allowed: (x: number, y: number) => boolean = () => true,
): Lair | null => {
  const ring = map.ring(least, most),
    fits = (x: number, y: number): boolean =>
      Math.hypot(x - eye.x, y - eye.y) >= CLOSE && allowed(x, y) && !sees(map, eye, x, y),
    found: Lair[] = [];
  for (const [ax, ay, bx, by] of fronts) {
    const long = Math.hypot(bx - ax, by - ay),
      mx = (ax + bx) / 2,
      my = (ay + by) / 2;
    if (long < 1 || Math.hypot(mx - eye.x, my - eye.y) > most) continue;
    for (const side of [OUT, -OUT]) {
      const x = mx + ((by - ay) / long) * side,
        y = my - ((bx - ax) / long) * side,
        far = map.far(x, y);
      if (far >= least && far <= most && fits(x, y)) found.push({ x, y, far, from: "door" });
    }
  }
  for (let k = 0; k < TRIES && ring.length; k += 1) {
    const at = ring[Math.floor(lot() * ring.length)];
    if (fits(at.x, at.y)) found.push({ ...at, from: hidden(map, eye, at.x, at.y) ? "corner" : "behind" });
  }
  const worth = ({ x, y, from }: Lair): number => {
    const way = Math.atan2(y - eye.y, x - eye.x);
    return (
      1.6 * Math.min(1, ...lately.map((q) => apart(way, q))) + { door: 0.7, corner: 0.5, behind: 0 }[from] + 0.4 * lot()
    );
  };
  return found.map((at) => ({ at, worth: worth(at) })).sort((a, b) => b.worth - a.worth)[0]?.at ?? null;
};
