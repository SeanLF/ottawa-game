import { z } from "zod";
import data from "./trial.json" with { type: "json" };

const n = z.number().positive(), point = z.tuple([z.number(), z.number()]);
export const trial = z.strictObject({
  hour: n.max(24), offer: n, reach: n, map: n, sprint: n, startle: n,
  walk: n, run: n, flee: n, eat: n, browse: n, browseEvery: n, honkEvery: n,
  gap: n, trail: n, beam: n, angle: n.max(Math.PI / 2), caught: n, patrol: n,
  listen: n, escort: n, bonus: n, reward: n.int(), bird: z.tuple([z.number(), z.number(), z.number().int()]),
  loops: z.tuple([z.array(point).min(3), z.array(point).min(3)]),
  says: z.tuple([z.string(), z.string(), z.string()]),
}).parse(data);

export type Step = 1 | 2 | 3;
export const objective = (fries: boolean, fed: boolean): Step => !fries ? 1 : !fed ? 2 : 3;
export type Mood = "waiting" | "eating" | "following" | "fleeing" | "browsing";
export interface Bird { mood: Mood; until: number }

export const nextBird = (bird: Bird, now: number, near: number, speed: number, jumping: boolean, feeds: boolean, browse: boolean): Bird => {
  const { mood, until } = bird;
  if (mood === "fleeing" && now < until) return bird;
  if (near < trial.startle && (speed >= trial.sprint || jumping) && mood !== "waiting") return { mood: "fleeing", until: now + trial.flee };
  if (feeds && near <= trial.reach && mood !== "following" && mood !== "eating") return { mood: "eating", until: now + trial.eat };
  if (mood === "fleeing") return { mood: "waiting", until: 0 };
  if ((mood === "eating" || mood === "browsing") && now >= until) return { mood: "following", until: 0 };
  if (mood === "following" && browse) return { mood: "browsing", until: now + trial.browse };
  return bird;
};

export const sees = (dx: number, dy: number, face: number, low: number, sameFloor: boolean, clear: boolean): boolean => {
  const far = Math.hypot(dx, dy), range = trial.beam * (1 - 0.55 * Math.min(1, Math.max(0, low)));
  return sameFloor && clear && far <= range && dx * Math.cos(face) + dy * Math.sin(face) >= far * Math.cos(trial.angle);
};

export const exposure = (was: number, dt: number, lit: boolean): number => lit ? was + dt : 0;
export const finished = (step: Step, through: boolean, gooseThrough: boolean): boolean => step === 3 && through && gooseThrough;
