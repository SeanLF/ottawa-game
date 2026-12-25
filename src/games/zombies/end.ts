import { z } from "zod";

const KNEES = 0.5, GROUND = 1.1, KNEELS = 0.58, LIES = 0.15, ROLL = 1.15, CARD = 1.7;
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
export interface Fall { high: number; roll: number; tilt: number; card: boolean }
/** His own fall, `age` seconds after the last bite: to the knees, then over to one side, a small bounce, and he looks along the ground. `high` is the share of the height of his eyes that is left. */
export const falls = (age: number): Fall => {
  const over = Math.max(0, Math.min(1, (age - KNEES) / (GROUND - KNEES))), bounce = age > GROUND ? 0.035 * Math.abs(Math.sin((age - GROUND) * 11)) * Math.exp(-(age - GROUND) * 7) : 0;
  return { high: 1 - (1 - KNEELS) * smooth(age / KNEES) - (KNEELS - LIES) * over * over + bounce, roll: ROLL * over * over, tilt: 0.3 * smooth(age / KNEES) * (1 - smooth(over)) + 0.12 * smooth(over), card: age > CARD };
};
const record = z.strictObject({ lasts: z.number().nonnegative(), hits: z.number().int().nonnegative() });
export type Best = z.infer<typeof record>;
/** The better of two rounds: the longer one, and of two equally long ones the one with more hits. */
export const better = (was: Best | null, now: Best): Best => (!was || now.lasts > was.lasts || (now.lasts === was.lasts && now.hits > was.hits) ? now : was);
export const minutes = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const KEY = "zombies";
export const best = {
  read: (): Best | null => { try { return record.parse(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return null; } },
  keep: (now: Best): void => { try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { return; } },
};
