import levels from "./levels.json" with { type: "json" };

export const LEVELS = ["low", "medium", "high"] as const;
export const CHOICES = ["automatic", ...LEVELS] as const;
export type Level = (typeof LEVELS)[number];
export type Choice = (typeof CHOICES)[number];
export interface Signals { memory?: number; threads?: number; handheld?: boolean; saveData?: boolean }
export interface Detail { level: Level; slow: number; fast: number; drops: number }

export const first = (choice: Choice, { memory = Infinity, threads = Infinity, handheld, saveData }: Signals): Detail => {
  const { lowMemory, lowThreads, midMemory, midThreads } = levels.automatic;
  const level = choice !== "automatic" ? choice : memory <= lowMemory || threads <= lowThreads ? "low"
    : handheld || saveData || memory <= midMemory || threads <= midThreads ? "medium" : "high";
  return { level, slow: 0, fast: 0, drops: 0 };
};

export const sample = (state: Detail, fps: number, seconds: number): Detail => {
  const { slowFps, fastFps, slowSeconds, fastSeconds, retrySeconds } = levels.automatic;
  const slow = fps < slowFps ? state.slow + seconds : 0, fast = fps >= fastFps ? state.fast + seconds : 0;
  const at = LEVELS.indexOf(state.level);
  if (at > 0 && slow >= slowSeconds) return { level: LEVELS[at - 1], slow: 0, fast: 0, drops: state.drops + 1 };
  if (at < LEVELS.length - 1 && fast >= fastSeconds + state.drops * retrySeconds) return { ...state, level: LEVELS[at + 1], slow: 0, fast: 0 };
  return { ...state, slow, fast };
};
