import { z } from "zod";
import data from "./trial.json" with { type: "json" };

const n = z.number().positive(), point = z.tuple([z.number(), z.number()]);
export const trial = z.strictObject({
  hour: n.max(24), offer: n, reach: n, map: n, sprint: n, startle: n,
  walk: n, run: n, flee: n, eat: n, browse: n, browseEvery: n, honkEvery: n,
  gap: n, trail: n, beam: n, angle: n.max(Math.PI / 2), patrol: n,
  /** After how many seconds a guard is sure of him: right before him, and at the end of the light. */ gets: z.tuple([n, n]),
  /** What he sees beside the light: how far, how wide to each side, after how many seconds; and what he forgets in a second. */ side: n, wide: n, aside: n, forgets: n,
  /** How far he hears somebody run, and walk upright. */ stamps: n, steps: n, hurries: n,
  /** How long the look through walls lasts, and how long until the next. */ scan: n, rests: n,
  listen: n, escort: n, bonus: n, reward: n.int(), bird: z.tuple([z.number(), z.number(), z.number().int()]),
  loops: z.array(z.strictObject({ level: z.number().int(), path: z.array(point).min(3) })).min(2),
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

/** How sure a guard gets of him in a second: 1 and he has him. Quickly right before him, slowly at the end of the light, and beside the light only close by. */
export const sees = (dx: number, dy: number, face: number, low: number, sameFloor: boolean, clear: boolean): number => {
  if (!sameFloor || !clear) return 0;
  const far = Math.hypot(dx, dy), less = 1 - 0.55 * Math.min(1, Math.max(0, low)), ahead = far ? (dx * Math.cos(face) + dy * Math.sin(face)) / far : 1, range = trial.beam * less, [near, end] = trial.gets;
  if (far <= range && ahead >= Math.cos(trial.angle)) return 1 / (near + (end - near) * (far / range));
  return far <= trial.side * less && ahead >= Math.cos(trial.wide) ? 1 / trial.aside : 0;
};
/** Whether he hears him, and looks round. Whoever is low makes no sound. */
export const hears = (far: number, pace: number, low: number, jumps: boolean, sameFloor: boolean): boolean => sameFloor && low < 0.3 && far < (jumps || pace >= trial.sprint ? trial.stamps : pace > 1 ? trial.steps : 0);
export const exposure = (was: number, dt: number, sure: number): number => sure > 0 ? Math.min(1, was + dt * sure) : Math.max(0, was - dt * trial.forgets);

type At = Readonly<{ x: number; y: number; level: number }>;
export interface Rise { levels: readonly [number, number]; low: readonly [number, number]; high: readonly [number, number] }
/** Where he goes next to get there: the place itself on the same floor, otherwise the foot or the head of the escalator on the shortest way. */
export const leads = (from: At, to: At, rises: readonly Rise[]): { x: number; y: number; up: boolean | null } => {
  const way = (at: At, left: readonly Rise[]): { far: number; x: number; y: number; up: boolean | null } => {
    if (at.level === to.level) return { far: Math.hypot(to.x - at.x, to.y - at.y), x: to.x, y: to.y, up: null };
    let best = { far: Infinity, x: to.x, y: to.y, up: null as boolean | null };
    for (const r of left) {
      const up = r.levels[0] === at.level;
      if (!up && r.levels[1] !== at.level) continue;
      const [[x, y], [u, v]] = up ? [r.low, r.high] : [r.high, r.low], far = Math.hypot(x - at.x, y - at.y) + Math.hypot(u - x, v - y) + way({ x: u, y: v, level: r.levels[up ? 1 : 0] }, left.filter((q) => q !== r)).far;
      if (far < best.far) best = { far, x, y, up };
    }
    return best;
  };
  const { x, y, up } = way(from, rises);
  return { x, y, up };
};
export const finished = (step: Step, through: boolean, gooseThrough: boolean): boolean => step === 3 && through && gooseThrough;
