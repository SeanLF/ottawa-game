import { z } from "zod";
import type { End } from "../board.ts";

const KNEES = 0.5,
  GROUND = 1.1,
  KNEELS = 0.58,
  LIES = 0.15,
  ROLL = 1.15,
  CARD = 1.7;
const smooth = (t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
export interface Fall {
  high: number;
  roll: number;
  tilt: number;
  card: boolean;
}
/** His own fall, `age` seconds after the last bite: to the knees, then over to one side, a small bounce, and he looks along the ground. `high` is the share of the height of his eyes that is left. */
export const falls = (age: number): Fall => {
  const over = Math.max(0, Math.min(1, (age - KNEES) / (GROUND - KNEES))),
    bounce = age > GROUND ? 0.035 * Math.abs(Math.sin((age - GROUND) * 11)) * Math.exp(-(age - GROUND) * 7) : 0;
  return {
    high: 1 - (1 - KNEELS) * smooth(age / KNEES) - (KNEELS - LIES) * over * over + bounce,
    roll: ROLL * over * over,
    tilt: 0.3 * smooth(age / KNEES) * (1 - smooth(over)) + 0.12 * smooth(over),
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
/** The better of two rounds: the one that got to the later wave, then the longer one, then the one with more hits. */
export const better = (was: Best | null, now: Best): Best =>
  !was || (now.wave - was.wave || now.lasts - was.lasts || now.hits - was.hits) > 0 ? now : was;
export const minutes = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
interface Told {
  now: Best;
  was: Best | null /** All the waves of the table, when he held out every one of them. */;
  held: number;
  by: string;
  saved: number;
  downs: readonly { says: string; value: number }[];
}
/** The card at the end: how far he came, what got him, what he put down, and what he had to beat. */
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
/** One line when a wave is over: what he did in it. */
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
