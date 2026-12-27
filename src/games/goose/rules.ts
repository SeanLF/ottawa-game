import { z } from "zod";
import { round } from "../shared/watch.ts";
import data from "./trial.json" with { type: "json" };

const n = z.number().positive();
export const trial = z
  .strictObject({
    hour: n.max(24),
    offer: n,
    reach: n,
    /** So near the tray he may take it. */ take: n,
    map: n,
    sprint: n,
    startle: n,
    walk: n,
    run: n,
    flee: n,
    eat: n,
    browse: n,
    browseEvery: n,
    honkEvery: n,
    gap: n,
    trail: n,
    patrol: n,
    escort: n,
    bonus: n,
    reward: n.int(),
    bird: z.tuple([z.number(), z.number(), z.number().int()]),
    loops: z.array(round).min(2),
    says: z.tuple([z.string(), z.string(), z.string()]),
  })
  .parse(data);

export type Step = 1 | 2 | 3;
export const objective = (fries: boolean, fed: boolean): Step => (!fries ? 1 : !fed ? 2 : 3);
export type Mood = "waiting" | "eating" | "following" | "fleeing" | "browsing";
export interface Bird {
  mood: Mood;
  until: number;
}

export const nextBird = (
  bird: Bird,
  now: number,
  near: number,
  speed: number,
  jumping: boolean,
  feeds: boolean,
  browse: boolean,
): Bird => {
  const { mood, until } = bird;
  if (mood === "fleeing" && now < until) return bird;
  if (near < trial.startle && (speed >= trial.sprint || jumping) && mood !== "waiting")
    return { mood: "fleeing", until: now + trial.flee };
  if (feeds && near <= trial.reach && mood !== "following" && mood !== "eating")
    return { mood: "eating", until: now + trial.eat };
  if (mood === "fleeing") return { mood: "waiting", until: 0 };
  if ((mood === "eating" || mood === "browsing") && now >= until) return { mood: "following", until: 0 };
  if (mood === "following" && browse) return { mood: "browsing", until: now + trial.browse };
  return bird;
};

export const finished = (step: Step, through: boolean, gooseThrough: boolean): boolean =>
  step === 3 && through && gooseThrough;
