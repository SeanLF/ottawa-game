import { z } from "zod";
import rinks from "../rinks/rinks.json" with { type: "json" };

const NEEDS = ["snow", "ice", "dry"] as const;
export type Need = (typeof NEEDS)[number];
export const needs = z.array(z.enum(NEEDS)).min(1);
const LIES = 0.35,
  DRY = 0.05,
  WORDS: Record<Need, string> = { snow: "Snow", ice: "Ice", dry: "Dry" };
/** What the ground offers at this depth of snow, 0 to 1: snow to ride on, ice on canal and rinks, or dry paving. */
const offers = (need: Need, snow: number): boolean =>
  ({ snow: snow >= LIES, ice: snow >= rinks.frost.early, dry: snow < DRY })[need];
/** Null when a ride can be taken now, else the one word that says what it waits for. */
export const waits = (all: readonly Need[] | undefined, snow: number): string | null =>
  !all || all.some((n) => offers(n, snow)) ? null : WORDS[all[0]];
interface Row {
  label: string;
  needs?: readonly Need[];
}

/** The rides that wait now, each with its word. */
export const waiting = (rows: Record<string, Row>, snow: number): Record<string, string> =>
  Object.fromEntries(
    Object.entries(rows).flatMap(([id, row]) => {
      const word = waits(row.needs, snow);
      return word ? [[id, word]] : [];
    }),
  );

export type Footing = "ice" | "smooth" | "rough";
export type Ground = "ice" | "paved";
/** What a ride that runs on one ground only has under it, or null when that ground is not there. `undefined` means nobody knows yet. */
export const footingOn = (
  ground: Ground,
  { ice, dry, deck, paved }: { ice: boolean; dry: boolean; deck: boolean; paved: () => Footing | null | undefined },
): Footing | null | undefined =>
  ground === "ice" ? (ice ? "ice" : null) : ice || !dry ? null : deck ? "smooth" : paved();
/** There was one ride "skates" that changed its boots with the ground. Whoever still has that in a dry month gets the wheels. */
export const fits = <R extends string>(ride: R, snow: number): R | "inline" =>
  ride === "skates" && !offers("ice", snow) && offers("dry", snow) ? "inline" : ride;
const FLUSH = 0.3,
  UNDER = 2.5;
/** Whether he stands on the ice: a rink is a floor at the height of its ice, a bridge over the canal lies well above it. Heights in metres, `feet` null while he has no ground yet. */
export const iced = (ice: number | null, deck: number | null, feet: number | null): boolean =>
  ice !== null && (deck === null || Math.abs(deck - ice) < FLUSH || feet === null || feet <= deck - UNDER);
type Rgb = readonly [number, number, number];
const EVEN = 128,
  SIDEWALK = 26;
/** What lies underfoot, from the two pictures of the ground of a block (each step of colour is 1/16 m, above 128 is inside): `mask` holds the ways of Solarpunk, slabs and water, `drive` the roads and the grass. Null is grass, water or bare earth. */
export const pavedAt = ([way, slabs, water]: Rgb, [road, sod]: Rgb, dream: boolean): Footing | null => {
  if (water > EVEN) return null;
  if (dream) return way > EVEN ? "rough" : slabs > EVEN ? "smooth" : null;
  if (road > EVEN - 2) return "smooth";
  return sod > EVEN ? null : slabs > EVEN || road > EVEN - SIDEWALK * 2 ? "smooth" : null;
};
