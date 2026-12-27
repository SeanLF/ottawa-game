import { type Blueprint, heightOf, placed } from "./blueprint.ts";
import type { Put } from "./furnish.ts";
import type { Guest } from "./guests.ts";
import type { Room } from "./plan.ts";
import { tillOf } from "./stalls.ts";
import { type Stands, tillAt } from "./till.ts";

/** The till of a stall, in the city, and the shop that it belongs to. */
export interface Counter extends Put {
  shop: Room;
}
export const countersOf = (h: Pick<Blueprint, "stalls" | "levels" | "street" | "at" | "facing">): Counter[] => {
  const { page, turn } = placed(h);
  return h.stalls.map((s) => {
    const { kind, ...t } = tillOf(s),
      [x, y] = page([t.x, t.y]);
    return {
      ...t,
      x,
      y,
      z: h.street + heightOf(h, s.level),
      turn: turn(s.turn),
      r: 0,
      shop: {
        name: s.en,
        kind,
        group: "market",
        area: 0,
        at: [x, y],
        floor: [],
        solid: [],
        glass: [],
        front: [],
        door: null,
        shut: false,
      },
    };
  });
};
/** The shop at whose counter he stands, when somebody is there to serve him. */
export const servedAt = (counters: readonly Counter[], people: readonly Guest[], me: Stands): Room | null => {
  const who = counters.length ? tillAt(counters, people, me) : null;
  return who
    ? counters.reduce((a, b) => (Math.hypot(a.x - who.x, a.y - who.y) <= Math.hypot(b.x - who.x, b.y - who.y) ? a : b))
        .shop
    : null;
};
