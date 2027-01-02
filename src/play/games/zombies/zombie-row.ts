import { z } from "zod";
import type { Folk } from "../../../life/people/person.ts";
import type { Module } from "..";
import type { Kind, Row, Sort, Wave } from "../game-table.ts";
import type { noise } from "./melee-sounds.ts";

const amount = z.number().positive(),
  numbers = z.strictObject({
    rest: amount,
    near: amount,
    far: amount,
    lost: amount,
    cap: amount.int(),
    placeNear: amount,
    placeFar: amount,
    arrival: amount,
    stranded: amount,
    growth: amount,
    intervalFactor: amount.max(1),
    intervalMin: amount,
    covers: amount,
    least: amount,
    sight: amount,
    hears: amount,
    calms: amount,
    freezes: amount,
    runs: amount,
    walks: amount,
    smells: amount,
    reach: amount,
    turns: amount,
    longer: amount,
    lies: amount,
    hearts: amount.int(),
    rounds: amount.int(),
    every: amount,
    reloads: amount,
    helps: amount,
    reaches: amount,
    loud: amount,
    panics: amount,
    hides: z.number().min(0).max(1),
    shelter: amount,
    gives: amount,
    stays: amount,
    picks: amount,
    officerReach: amount,
    officerEvery: amount,
    officerBlow: amount,
  });
const kinds = z.strictObject({
  adults: z.custom<Kind>(Boolean),
  children: z.custom<Kind>(Boolean),
  dogs: z.custom<Kind>(Boolean),
});
export const address = new URLSearchParams(location.search),
  quietly = address.has("still");

export interface Setting {
  stage: Parameters<Module["start"]>[0];
  crowd: Folk;
  sounds: ReturnType<typeof noise>;
  rules: z.infer<typeof numbers>;
  who: z.infer<typeof kinds>;
  sorts: Record<string, Sort>;
  waves: readonly Wave[];
  plain: string;
}
export const readRow = (row: Row): Pick<Setting, "rules" | "who" | "sorts" | "waves" | "plain"> => {
  const rules = numbers.parse(row.numbers),
    who = kinds.parse(row.kinds),
    sorts: Record<string, Sort> = row.sorts ?? {},
    waves = row.waves ?? [],
    [plain] = Object.keys(sorts);
  return { rules, who, sorts, waves, plain };
};
