import { ROOMS, STALLS } from "../inside/rooms.ts";
import type { Row } from "./finder.ts";

/** Known everywhere in the city, as a landmark is. */
const WEIGHT = 2;
/** The rooms of the halls as lines of the search: under their own name, that of their house, and the French of both. */
export const rowsOf = (book: Readonly<Record<string, string>>): Row[] =>
  ROOMS.map(({ id, name, also, house, x, y, cities }): Row => {
    const names = [...also, house],
      more = new Set([...names, ...[name, ...names].flatMap((one) => book[one] ?? [])]);
    return [
      name,
      [...more].join("; "),
      "room",
      Math.round(x),
      Math.round(y),
      WEIGHT,
      null,
      undefined,
      { id, house, cities },
    ];
  });
/** The shops of the city data that a stall stands for, each at the counter of that stall. */
export const STALLED: Row[] = STALLS.flatMap(({ id, also, house, x, y, cities }) =>
  also.map((name): Row => [name, "", "shop", Math.round(x), Math.round(y), 0, null, undefined, { id, house, cities }]),
);
