import { z } from "zod";
import file from "./map-coordinates.json" with { type: "json" };
import { split } from "./map-data-schema.ts";

const box = z.object({ x0: z.number(), y0: z.number(), x1: z.number(), y1: z.number() });
export const place = z
  .object({
    version: z.number(),
    planet: z.string(),
    reach: box,
    land: box,
    home: z.object({ x: z.number(), y: z.number() }),
    steps: z.array(z.number()),
    many: z.number(),
    least: z.number(),
  })
  .parse(file);

export interface Spot {
  x: number;
  y: number;
}
export interface View extends Spot {
  zoom: number;
  wide: number;
  high: number;
}
const COUNT = 2 ** 14,
  cut = new Set(split);
export const SIDE = 4096;
export const spotOf = (lng: number, lat: number): Spot => ({
  x: ((lng + 180) / 360) * COUNT,
  y: ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * COUNT,
});
export const lngLatOf = ({ x, y }: Spot): [lng: number, lat: number] => [
  (x / COUNT) * 360 - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / COUNT))) * 180) / Math.PI,
];
export const pixels = (zoom: number): number => 512 * 2 ** (zoom - 14);
export const onView = (view: View, { x, y }: Spot): Spot => {
  const k = pixels(view.zoom);
  return { x: (x - view.x) * k + view.wide / 2, y: (y - view.y) * k + view.high / 2 };
};
export const inView = (view: View, { x, y }: Spot): Spot => {
  const k = pixels(view.zoom);
  return { x: view.x + (x - view.wide / 2) / k, y: view.y + (y - view.high / 2) / k };
};
const quartersOf = (x: number, y: number, a: Spot, b: Spot): string[] =>
  [0, 1, 2, 3].flatMap((q) => {
    const left = x + (q & 1) / 2,
      top = y + (q >> 1) / 2;
    return left < b.x && left + 0.5 > a.x && top < b.y && top + 0.5 > a.y ? [`${x}_${y}_${q}`] : [];
  });
export const squaresIn = (view: View): string[] => {
  const a = inView(view, { x: 0, y: 0 }),
    b = inView(view, { x: view.wide, y: view.high }),
    { x0, y0, x1, y1 } = place.reach,
    out: string[] = [];
  for (let y = Math.max(y0, Math.floor(a.y)); y <= Math.min(y1, Math.floor(b.y)); y += 1)
    for (let x = Math.max(x0, Math.floor(a.x)); x <= Math.min(x1, Math.floor(b.x)); x += 1) {
      const key = `${x}_${y}`;
      if (!cut.has(key)) out.push(key);
      else out.push(...quartersOf(x, y, a, b));
    }
  return out;
};
export const cornerOf = (key: string): Spot => {
  if (key === THEN) return place.home;
  const [x, y] = key.split("_").map(Number);
  return { x, y };
};
export const THEN = "then";
export const addressOf = (key: string): string => `/models/corner/lines-${place.version}-${key}.bin`;

const MARGIN = 2,
  DRIFT = 0.45,
  SHARP = 0.01;
export const stale = (painted: View, now: View, still: boolean): boolean => {
  const k = 2 ** (now.zoom - painted.zoom),
    at = onView({ ...painted, zoom: now.zoom }, now),
    room = (size: number, off: number, needs: number): boolean =>
      (size * k) / 2 - Math.abs(off - size / 2) >= needs / 2 - MARGIN;
  if (Math.abs(now.zoom - painted.zoom) > (still ? SHARP : DRIFT)) return true;
  return !room(painted.wide, at.x, now.wide) || !room(painted.high, at.y, now.high);
};
export const canvasFor = (wide: number, high: number, density: number, most: number) => {
  const ratio = Math.min(density, Math.sqrt(most / (wide * high))),
    b = wide + high,
    rest = most / ratio ** 2 - wide * high,
    more = Math.max(0, (Math.sqrt(b * b + 4 * rest) - b) / 2);
  return { wide: Math.floor(wide + more), high: Math.floor(high + more), ratio };
};
