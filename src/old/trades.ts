import { PLANS } from "../design/shops.ts";
import told from "./shops.json" with { type: "json" };

/** Room codes from here on are shops of the 1890s, a trade times four plus its arrangement. Below are those of src/design/rooms.json. */
export const THEN = 64;
/** What a board of that time carries as its kind, so that all that reads boards knows it. */
const SORT = "1890/1890 ";
const { trades } = told,
  called = new Map(trades.map(({ name }, k) => [name, k])),
  one = (name: string): number => {
    const k = called.get(name);
    if (k === undefined) throw new Error(`no such trade: ${name}`);
    return k;
  },
  unknown = told.unknown.map(one);
/** The trades of today's rooms, by the number of the room. */
export const nowadays = told.now.map(one);
/** The words on every board, each with its trade. */
export const boards = trades.flatMap(({ name, is }) => is.map((what) => ({ what, sort: `${SORT}${name}` })));
/** The room behind a board of the 1890s: its trade, counted from 1. 0 is no such board. */
export const tradeOf = (sort: string): number =>
  sort.startsWith(SORT) ? (called.get(sort.slice(SORT.length)) ?? 0) + 1 : 0;
/** The code of a room: `trade` as tradeOf gives it, 0 for a front without a board. `dice` is any number from 0 on. */
export const codeOf = (trade: number, dice: number): number =>
  THEN + (trade ? trade - 1 : unknown[Math.floor(dice / PLANS) % unknown.length]) * PLANS + (Math.floor(dice) % PLANS);
