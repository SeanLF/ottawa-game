import { MathUtils } from "three";
import { z } from "zod";
import type { End } from "../../../base/contracts/board.ts";

const KNEES = 0.5,
  GROUND = 1.1,
  KNEELS = 0.58,
  LIES = 0.15,
  ROLL = 1.15,
  CARD = 1.7;
export interface Fall {
  high: number;
  roll: number;
  tilt: number;
  card: boolean;
}
export const falls = (age: number): Fall => {
  const over = Math.max(0, Math.min(1, (age - KNEES) / (GROUND - KNEES))),
    bounce = age > GROUND ? 0.035 * Math.abs(Math.sin((age - GROUND) * 11)) * Math.exp(-(age - GROUND) * 7) : 0;
  return {
    high: 1 - (1 - KNEELS) * MathUtils.smoothstep(age / KNEES, 0, 1) - (KNEELS - LIES) * over * over + bounce,
    roll: ROLL * over * over,
    tilt:
      0.3 * MathUtils.smoothstep(age / KNEES, 0, 1) * (1 - MathUtils.smoothstep(over, 0, 1)) +
      0.12 * MathUtils.smoothstep(over, 0, 1),
    card: age > CARD,
  };
};
export const record = z.strictObject({
  wave: z.number().int().positive().default(1),
  lasts: z.number().nonnegative(),
  hits: z.number().int().nonnegative(),
  run: z.number().int().nonnegative().default(0),
});
export type Best = z.infer<typeof record>;
export const better = (was: Best | null, now: Best): Best =>
  !was || (now.wave - was.wave || now.lasts - was.lasts || now.hits - was.hits) > 0 ? now : was;
export const minutes = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
export const reunites = <T>(lost: T | undefined, here: readonly T[], zombie: (one: T) => boolean): T | undefined =>
  lost !== undefined && here.includes(lost) && !zombie(lost) ? lost : undefined;
interface Told {
  now: Best;
  was: Best | null;
  held: number;
  by: string;
  saved: number;
  downs: readonly { says: string; value: number }[];
}
export const ending = ({ now, was, held, by, saved, downs }: Told): End => ({
  title: held ? `You held out all ${held} waves` : `You got to wave ${now.wave}`,
  facts: [
    ...(held ? [{ says: "Wave reached", value: String(now.wave) }] : []),
    { says: "Time", value: minutes(now.lasts) },
    ...(by ? [{ says: "Killed by", value: by }] : []),
    ...downs.filter(({ value }) => value).map(({ says, value }) => ({ says, value: String(value) })),
    { says: "Best streak", value: String(now.run) },
    { says: "People saved", value: String(saved) },
    ...(was && better(was, now) === was
      ? [{ says: "Your best", value: `Wave ${was.wave}, ${minutes(was.lasts)}` }]
      : []),
  ],
  ...((!was || better(was, now) === now) && {
    note: was ? `Your best so far, before it was wave ${was.wave}` : "Your first round",
  }),
});
export interface Tally {
  downs: number;
  heads: number;
  saved: number;
}
export const waveOver = (wave: number, { downs, heads, saved }: Tally): string => {
  const did = [
    `${downs} ${downs === 1 ? "kill" : "kills"}`,
    ...(heads ? [`${heads} ${heads === 1 ? "headshot" : "headshots"}`] : []),
    ...(saved ? [`${saved} saved`] : []),
  ];
  return `Wave ${wave} cleared${downs ? `: ${did.join(", ")}` : ""}.`;
};
const KEY = "zombies";
export const best = {
  read: (): Best | null => {
    try {
      return record.parse(JSON.parse(localStorage.getItem(KEY) ?? "null"));
    } catch {
      return null;
    }
  },
  keep: (now: Best): void => {
    try {
      localStorage.setItem(KEY, JSON.stringify(now));
    } catch {
      return;
    }
  },
};
