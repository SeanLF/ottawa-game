import { Color } from "three";
import { kindTop } from "../../../base/design/item-height.ts";
import type { Kind } from "../../../base/design/item-kind.ts";
import { inFront, outOf, sideOf, spotOf } from "../../buildings/interiors/doorway-lanes.ts";
import type { Door } from "../../buildings/interiors/plan.ts";
import { iced } from "../../sport/rinks/rink-clearance.ts";
import type { Item } from "./item-meshes.ts";
import { kindLight, lampTone, lightParts } from "./lamps.ts";
import { ALWAYS, type Part, POOL } from "./part-layout.ts";
import type { Level, Row } from "./shape-catalogue.ts";
import { signShape } from "./signs/index.ts";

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
const WIDE = 0.4,
  NUDGE = 0.01,
  SITS_UNDER = 1.2;
const between = ([low, high]: [number, number], at: number) => low + (high - low) * at,
  hue = new Color();
const linear = (code: string): [number, number, number] => {
  hue.set(code);
  return [hue.r, hue.g, hue.b];
};
export const under = ({ looks, size }: Pick<Kind, "looks" | "size">, top: (shape: string) => number): boolean =>
  kindTop({ looks, size }, top) < SITS_UNDER;
const isLamp = ({ family, name }: Pick<Kind, "family" | "name">): boolean => family === "lamp" || name.includes("lamp");
const clearRow = (kinds: readonly Kind[], row: Row, doors: readonly Door[]): Row | null => {
  const [which, x, y] = row;
  if (!doors.some((d) => inFront(d, x, y))) return row;
  if (!isLamp(kinds[which])) return null;
  let [px, py] = [x, y],
    moved = false;
  for (let tries = 0; tries < doors.length; tries += 1) {
    const door = doors.find((d) => inFront(d, px, py));
    if (!door) break;
    const sign = sideOf(door, px, py) < 0 ? -1 : 1;
    [px, py] = spotOf(door, sign * (door.half + WIDE + NUDGE), outOf(door, px, py));
    moved = true;
  }
  return moved ? ([which, px, py, ...row.slice(3)] as Row) : row;
};
export const clearOf = (kinds: readonly Kind[], rows: readonly Row[], doors: readonly Door[]): Row[] =>
  rows.flatMap((row) => {
    const kept = clearRow(kinds, row, doors);
    return kept ? [kept] : [];
  });
export const standing = (kinds: readonly Kind[], rows: readonly Row[]): { parts: Part[]; items: Item[] } => {
  const parts: Part[] = [],
    items: Item[] = [];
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
    const look = pick(kind.looks, lot(seed, 1)).parts;
    items.push({
      x,
      y,
      face,
      size,
      ...(high !== null && { high }),
      city: kind.city,
      months,
      old: kind.old,
      laid: look.map(([given, out = 0, side = 0, up = 0, turn = 0]) => [signShape(given, words), out, side, up, turn]),
    });
    for (const [given, out = 0, side = 0, up = 0, turn = 0, paint = 0] of look) {
      const shape = signShape(given, words);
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
    }
    const lit = kindLight(kind);
    for (const part of lit ? lightParts(lit) : []) {
      const [out, side, up] = part.at;
      parts.push({
        ...base,
        shape: POOL,
        ...spot(out, side),
        up: 0.09,
        turn: 0,
        long: 1,
        size,
        tone: lampTone(part),
        reach: 420,
        near: 0,
        lightHeight: up * size - 0.09,
        ...(side !== lit?.at[1] && { lightEdge: true }),
        ...(part.aim && { lightDown: true }),
      });
    }
  }
  return { parts, items };
};
const FLAT = 0.35,
  TALL = 2,
  CLOSE = 60,
  SPECK = 110;
export const castTo = (high: number): number => (high < FLAT ? 0 : high < TALL ? CLOSE : Infinity);
export const levelAt = (far: number, near: number, simple: boolean): Level =>
  far < near ? "near" : simple && far > SPECK ? "speck" : "far";
