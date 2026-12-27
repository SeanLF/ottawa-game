import { Color } from "three";
import { iced } from "../rinks/clear.ts";
import { ALWAYS, type Part, POOL, type Stand } from "./parts.ts";
import type { Kind, Level, Row } from "./stock.ts";

const LOTS = 9973,
  HALF = Math.PI / 2;
const lot = (seed: number, turn: number): number => (((seed * 0.6180339887 + turn * 0.7548776662) % 1) + 1) % 1;
export const monthsOf = ([from, to]: [number, number]): number => {
  let mask = 0;
  for (let m = from; ; m = (m % 12) + 1) {
    mask |= 1 << (m - 1);
    if (m === to) return mask;
  }
};
export const inMonth = (months: number, month: number): boolean => ((months >> (month - 1)) & 1) === 1;
export const pick = <T extends { share?: number }>(list: readonly T[], at: number): T => {
  let left = at * list.reduce((a, q) => a + (q.share ?? 1), 0);
  return list.find((q) => (left -= q.share ?? 1) < 0) ?? list[list.length - 1];
};
const SITS_UNDER = 1.2;
const between = ([low, high]: [number, number], at: number) => low + (high - low) * at,
  hue = new Color();
const linear = (code: string): [number, number, number] => {
  hue.set(code);
  return [hue.r, hue.g, hue.b];
};
/** Whether every shape of a kind stays under the eyes of somebody who sits, by the tops of the shapes. */
export const under = ({ looks, size }: Pick<Kind, "looks" | "size">, top: (shape: string) => number): boolean =>
  looks.every((l) => l.parts.every(([shape, , , up = 0]) => (up + top(shape)) * (size?.[1] ?? 1) < SITS_UNDER));
export const standing = (kinds: readonly Kind[], rows: readonly Row[]): { parts: Part[]; stands: Stand[] } => {
  const parts: Part[] = [],
    stands: Stand[] = [];
  for (const [which, x, y, face, seed, high = null, scale = 1, ...words] of rows) {
    const kind = kinds[which],
      ox = Math.cos(face),
      oy = Math.sin(face),
      months = (kind.months && lot(seed, 4) >= (kind.rest ?? 0) ? monthsOf(kind.months) : ALWAYS) & ~iced(x, y),
      size = between(kind.size ?? [1, 1], seed / LOTS) * scale,
      spot = (out: number, side: number) => ({
        x: x + (ox * out - oy * side) * size,
        y: y + (oy * out + ox * side) * size,
      }),
      tint = kind.tints?.[Math.floor(lot(seed, 2) * kind.tints.length)] ?? "#ffffff",
      wear = between(kind.wear ?? [0.15, 0.35], lot(seed, 3)),
      base = {
        size,
        city: kind.city,
        months,
        old: kind.old,
        foot: [x, y] as [number, number],
        ...(high !== null && { high }),
      };
    for (const [shape, out = 0, side = 0, up = 0, turn = 0, paint = 0] of pick(kind.looks, lot(seed, 1)).parts)
      parts.push({
        ...base,
        shape,
        ...spot(out, side),
        up: up * size,
        turn: face + HALF + turn,
        long: 1,
        tone: [...linear(typeof tint === "string" ? tint : (tint[paint] ?? tint[0])), wear],
        reach: kind.see,
        near: kind.near,
        ...(words.length && { words }),
      });
    if (kind.glow) {
      const [out, reach, power, colour] = kind.glow;
      parts.push({
        ...base,
        shape: POOL,
        ...spot(out, 0),
        up: 0.09,
        turn: 0,
        long: 1,
        size: size * reach * 2,
        tone: [...linear(colour), power],
        reach: 420,
        near: 0,
      });
    }
    for (const [out, side, r] of kind.solid)
      stands.push({
        ...spot(out, side),
        r: r * size,
        city: kind.city,
        months,
        old: kind.old,
        ...(kind.low ? { low: true } : {}),
      });
  }
  return { parts, stands };
};
export const FLAT = 0.35,
  TALL = 2,
  CLOSE = 25,
  SPECK = 110;
export const castTo = (high: number): number => (high < FLAT ? 0 : high < TALL ? CLOSE : Infinity);
export const levelAt = (far: number, near: number, simple: boolean): Level =>
  far < near ? "near" : simple && far > SPECK ? "speck" : "far";
