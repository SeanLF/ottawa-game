import { pick } from "../cities/city.ts";
import { z } from "zod";
import type { State } from "../core/world.ts";
import raw from "./lines.json" with { type: "json" };

const all = z.array(z.string().min(1).max(84)).min(1),
  moment = z.strictObject({
    any: all,
    today: all.optional(),
    old: all.optional(),
    solarpunk: all.optional(),
    cyberpunk: all.optional(),
  });
const { solemn, ...moments } = z
  .strictObject({
    arrest: moment,
    broke: moment,
    court: moment,
    down: moment,
    sorry: moment,
    jail: moment,
    up: moment,
    /** After he hurt or killed people nobody makes light of it. */ hurt: moment,
    /** After a wreck that he pays for nobody says that it cost nothing. */ plane: moment,
    solemn: z.strictObject({
      arrest: z.string(),
      broke: z.string(),
      court: z.string(),
      down: z.string(),
      sorry: z.string(),
      jail: z.string(),
      up: z.string(),
      hurt: z.string(),
      plane: z.string(),
    }),
  })
  .parse(raw);
export type Moment = keyof typeof moments;
/** What stands on the screen at a moment of an arrest. `roll` is from 0 to 1. After the War Memorial nobody jokes. */
export const lineOf = (what: Moment, style: State["style"], grave: boolean, roll: number): string => {
  if (grave) return solemn[what];
  const { any } = moments[what],
    own = pick<string[]>(moments[what] as Partial<Record<string, string[]>>, style) ?? [],
    lines = [...own, ...any];
  return lines[Math.min(lines.length - 1, Math.floor(roll * lines.length))];
};
