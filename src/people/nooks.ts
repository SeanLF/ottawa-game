import { fameOf, useOf } from "../day/doors.ts";
import type { Sign } from "../buildings/signs";

/** A place at a house front. `face` is the way whoever comes first looks. */
export interface Nook {
  x: number;
  y: number;
  face: number;
}
/** At the wall beside the door; before a door that is shut; at the door of a club, where somebody lets people in; at the window of whoever sells food late; at the hatch of a hut; on the edge of the pavement before a bar. */
export const SORTS = ["wall", "shut", "queue", "window", "hatch", "kerb"] as const;
export type Sort = (typeof SORTS)[number];
const LEAST = 4.5,
  SIDE = 1.1,
  OUT = 0.34,
  EACH = 5,
  DOOR = 0.6,
  COUNTER = 0.85,
  LIKED = 0.3,
  CLUBS = ["dance_club", "music_venue", "nightlife", "lounge"],
  LATE = /shawarma|poutine|pizza|kebab|falafel/i,
  STEP = 0.1,
  WIDEST = 9;
const mark = (name: string): number => {
  let h = 2166136261;
  for (let k = 0; k < name.length; k += 1) h = Math.imul(h ^ name.charCodeAt(k), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
};
/** Whether people queue here: before most clubs, and before a bar only when it is well liked. */
const drawn = (name: string, sort: string): boolean =>
  useOf(sort) === "night" && (CLUBS.some((c) => sort.includes(c)) || fameOf(name) > LIKED);
/** The places of one sort. They are always at the same houses: people have their places, and one house in five has one at its wall. */
export const nooksOf = (signs: Iterable<Sign>, which: Sort): Nook[] =>
  [...signs].flatMap(([ax, ay, bx, by, , , name, sort]) => {
    const long = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / long,
      uy = (by - ay) / long,
      away = Math.atan2(-ux, uy),
      at = (s: number, out: number, face = away): Nook[] => [
        { x: ax + ux * s + uy * out, y: ay + uy * s - ux * out, face },
      ];
    if (which === "queue" || which === "kerb")
      return long > 3 && drawn(name, sort) ? at(long / 2 + (which === "queue" ? 0.9 : -0.6), DOOR) : [];
    if (which === "window")
      return LATE.test(name) && useOf(sort) === "food" ? at(long / 2, COUNTER, away + Math.PI) : [];
    if (which === "hatch") return at(long / 2, COUNTER, away + Math.PI);
    return long < LEAST || mark(name) % EACH ? [] : at(which === "shut" ? long / 2 : long - SIDE, OUT);
  });
/** The same place moved ahead to the edge of the pavement, or null where there is no street before the house. */
export const edgeOf = ({ x, y, face }: Nook, street: (x: number, y: number) => boolean): Nook | null => {
  const dx = Math.cos(face),
    dy = Math.sin(face);
  for (let d = 1.5; d < WIDEST; d += STEP)
    if (street(x + dx * d, y + dy * d)) return { x: x + dx * (d - 0.25), y: y + dy * (d - 0.25), face };
  return null;
};
