import type { State } from "../world.ts";

export type List = State["style"] | "chase" | "oldchase";
export const wanted = (style: State["style"], chased: boolean): List => (!chased ? style : style === "old" ? "oldchase" : "chase");
/** Any song but the one before it. `roll` is from 0 to 1. */
export const next = <T extends { id: string }>(all: readonly T[], last: string | undefined, roll: number): T => {
  const fresh = all.filter((s) => s.id !== last), from = fresh.length ? fresh : all;
  return from[Math.min(from.length - 1, Math.floor(roll * from.length))];
};
