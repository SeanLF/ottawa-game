import { PLANS } from "../design/shops.ts";
import told from "./shops.json" with { type: "json" };

export const THEN = 64;
const SORT = "1890/1890 ";
const { trades } = told,
  called = new Map(trades.map(({ name }, k) => [name, k])),
  one = (name: string): number => {
    const k = called.get(name);
    if (k === undefined) throw new Error(`no such trade: ${name}`);
    return k;
  },
  unknown = told.unknown.map(one);
export const nowadays = told.now.map(one);
export const boards = trades.flatMap(({ name, is }) => is.map((what) => ({ what, sort: `${SORT}${name}` })));
export const tradeOf = (sort: string): number =>
  sort.startsWith(SORT) ? (called.get(sort.slice(SORT.length)) ?? 0) + 1 : 0;
export const codeOf = (trade: number, dice: number): number =>
  THEN + (trade ? trade - 1 : unknown[Math.floor(dice / PLANS) % unknown.length]) * PLANS + (Math.floor(dice) % PLANS);
