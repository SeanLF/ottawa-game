import { among } from "../../../base/city-styles/city.ts";
import { type Blueprint, heightOf, placed, type Style } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { customerAt } from "./stalls.ts";

export interface Stand {
  hall: string;
  house: string;
  level: number;
  x: number;
  y: number;
  z: number;
  look: number | null;
  tilt: number;
}
export interface Named extends Stand {
  id: string;
  name: string;
  also: readonly string[];
  at: readonly [number, number];
  cities: readonly Style[];
  look: number;
}
const standsIn = (h: Blueprint, style: Style): boolean => among(h.cities, style);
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
export const together = (house: string, from: number | null, to: number): boolean => {
  const high = (level: number): boolean =>
    HALLS.find((h) => h.name === house)?.levels.find((l) => l.level === level)?.clear !== undefined;
  return from !== null && (from === to || (!high(from) && !high(to)));
};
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
