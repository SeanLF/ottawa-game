import { ROOMS, STALLS } from "../../place/buildings/interiors/rooms.ts";
import type { Row } from "./finder.ts";

const WEIGHT = 2;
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
export const STALLED: Row[] = STALLS.flatMap(({ id, also, house, x, y, cities }) =>
  also.map((name): Row => [name, "", "shop", Math.round(x), Math.round(y), 0, null, undefined, { id, house, cities }]),
);
