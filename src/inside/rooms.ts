import { among } from "../cities/city.ts";
import { type Blueprint, heightOf, placed, type Style } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { customerAt } from "./stalls.ts";

export interface Stand {
  /** Its hall, and the name that the plan of that hall has. */ hall: string;
  house: string;
  level: number;
  x: number;
  y: number /** The height of the floor. */;
  z: number /** Which way he looks, or nothing when he keeps his own way. */;
  look: number | null;
  tilt: number;
}
/** A room of a hall with a name of its own: he comes to it from the map and from the search. */
export interface Named extends Stand {
  id: string;
  name: string /** Other words that find it. */;
  also: readonly string[] /** Where its name stands on the map. */;
  at: readonly [number, number];
  cities: readonly Style[];
  look: number;
}
const standsIn = (h: Blueprint, style: Style): boolean => among(h.cities, style);
/** All of them, made from the blueprints. A floor high over the city is also found under the name on its elevator. */
export const ROOMS: readonly Named[] = HALLS.flatMap((h) => {
  const { page, turn } = placed(h);
  return h.rooms.flatMap((r): Named[] => {
    if (!r.stand) return [];
    const [x, y] = page(r.stand.at),
      [x0, y0, x1, y1] = r.box,
      high = h.levels.find((l) => l.level === r.level)?.clear !== undefined;
    return [
      {
        id: `${h.id} ${r.id}`,
        name: r.name,
        also: high && h.lift ? [h.lift.sign.en, h.lift.sign.fr] : [],
        hall: h.id,
        house: h.name,
        level: r.level,
        x,
        y,
        z: h.street + heightOf(h, r.level),
        look: turn(r.stand.turn),
        tilt: r.stand.tilt,
        at: page([(x0 + x1) / 2, (y0 + y1) / 2]),
        cities: h.cities,
      },
    ];
  });
});
/** The stalls that stand for shops of the city data: the search leads him to their counter. */
export const STALLS: readonly Named[] = HALLS.flatMap((h) => {
  const { page, turn } = placed(h);
  return h.stalls
    .filter((s) => s.also.length)
    .map((s): Named => {
      const [x, y] = page(customerAt(s));
      return {
        id: `${h.id} stall ${s.en}`,
        name: s.en,
        also: s.also,
        hall: h.id,
        house: h.name,
        level: s.level,
        x,
        y,
        z: h.street + heightOf(h, s.level),
        look: turn(s.turn + 180),
        tilt: 0,
        at: page(s.at),
        cities: h.cities,
      };
    });
});
/** Whether one walks from one floor of a house to the other. A floor high over the city is reached in another way. */
export const together = (house: string, from: number | null, to: number): boolean => {
  const high = (level: number): boolean =>
    HALLS.find((h) => h.name === house)?.levels.find((l) => l.level === level)?.clear !== undefined;
  return from !== null && (from === to || (!high(from) && !high(to)));
};
/** Where he comes to when he points at a floor on the plan of a hall. From a floor that is `together` with it he goes right there, from anywhere else to the nearest room with a name of its own, on that floor if there is one. */
export const pointed = (
  house: string,
  style: Style,
  p: { x: number; y: number },
  level: number,
  from: number | null,
): Stand | null => {
  const h = HALLS.find((one) => one.name === house && standsIn(one, style));
  if (!h) return null;
  if (together(house, from, level))
    return { hall: h.id, house, level, x: p.x, y: p.y, z: h.street + heightOf(h, level), look: null, tilt: 0 };
  const far = (r: Named): number => Math.hypot(r.x - p.x, r.y - p.y) + (r.level === level ? 0 : 1e6);
  return ROOMS.filter((r) => r.hall === h.id).sort((a, b) => far(a) - far(b))[0] ?? null;
};
