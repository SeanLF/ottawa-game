import { type CHOICES, LEVELS } from "../contracts/ease.ts";
import levels from "./levels.json" with { type: "json" };

export type Level = (typeof LEVELS)[number];
export type Choice = (typeof CHOICES)[number];
export interface Signals {
  memory?: number;
  threads?: number;
  handheld?: boolean;
  saveData?: boolean;
}
export interface Detail {
  level: Level;
  slow: number;
  fast: number;
  drops: number;
}

export const first = (
  choice: Choice,
  { memory = Infinity, threads = Infinity, handheld, saveData }: Signals,
): Detail => {
  const { lowMemory, lowThreads, midMemory, midThreads } = levels.automatic;
  const level =
    choice !== "automatic"
      ? choice
      : handheld || memory <= lowMemory || threads <= lowThreads
        ? "low"
        : saveData || memory <= midMemory || threads <= midThreads
          ? "medium"
          : "high";
  return { level, slow: 0, fast: 0, drops: 0 };
};

export const patience = ({ memory = Infinity, threads = Infinity, handheld }: Signals): number =>
  handheld || memory <= levels.automatic.midMemory || threads <= levels.automatic.midThreads
    ? 1
    : levels.automatic.patience;

export interface Bounds {
  least: Level;
  most: Level;
  waits: number;
}
export const bounds = (signals: Signals): Bounds => {
  const waits = patience(signals);
  return { least: waits > 1 ? "medium" : "low", most: signals.handheld ? "low" : "high", waits };
};

const STALLS = 0.12;
export const typical = (frames: readonly number[]): number => {
  const kept = [...frames].sort((a, b) => a - b).slice(0, Math.ceil(frames.length * (1 - STALLS)));
  return (1000 * kept.length) / kept.reduce((sum, ms) => sum + ms, 0);
};

export const sample = (
  state: Detail,
  fps: number,
  seconds: number,
  { least, most, waits }: Bounds = { least: "low", most: "high", waits: 1 },
): Detail => {
  const { slowFps, fastFps, slowSeconds, fastSeconds, retrySeconds } = levels.automatic;
  const slow = fps < slowFps ? state.slow + seconds : 0,
    fast = fps >= fastFps ? state.fast + seconds : 0;
  const at = LEVELS.indexOf(state.level);
  if (at > LEVELS.indexOf(least) && slow >= slowSeconds * (state.level === "medium" ? waits : 1))
    return { level: LEVELS[at - 1], slow: 0, fast: 0, drops: state.drops + 1 };
  if (at < LEVELS.indexOf(most) && fast >= fastSeconds + state.drops * retrySeconds)
    return { ...state, level: LEVELS[at + 1], slow: 0, fast: 0 };
  return { ...state, slow, fast };
};

export interface Frames {
  fps: number;
  seconds: number;
  spikes: number;
}

export const history = (before: readonly Frames[], next: Frames): Frames[] => {
  const out = [...before, next];
  let seconds = 0,
    k = out.length;
  while (k > 0 && seconds < levels.notice.history) seconds += out[--k].seconds;
  return out.slice(k);
};

export const needsOffer = (samples: readonly Frames[]): boolean => {
  const rule = levels.notice;
  const read = (from: number, to: number) => {
    let age = 0,
      seconds = 0,
      bad = 0,
      fps = 0,
      spiky = 0;
    for (let k = samples.length - 1; k >= 0 && age < to; k -= 1) {
      const sample = samples[k],
        overlap = Math.max(0, Math.min(to, age + sample.seconds) - Math.max(from, age));
      age += sample.seconds;
      if (!overlap) continue;
      seconds += overlap;
      if (sample.fps < rule.slowFps) bad += overlap;
      if (sample.spikes >= rule.spikes) spiky += 1;
      fps += sample.fps * overlap;
    }
    return { seconds, bad, spiky, fps: fps / seconds };
  };
  const steady = read(0, rule.steadyWindow),
    spikes = read(0, rule.spikeWindow);
  if (steady.seconds >= rule.steadyWindow - 0.01 && steady.bad >= rule.steadyBad) return true;
  if (spikes.seconds >= rule.steadyWindow && spikes.spiky >= rule.spikeSamples) return true;
  const recent = read(0, rule.trendWindow),
    early = read(rule.history - rule.trendWindow, rule.history);
  return (
    early.seconds >= rule.trendWindow - 0.01 && recent.fps < rule.trendFps && early.fps - recent.fps >= rule.trendDrop
  );
};

export const spikeAt = (hz: number): number => (1000 * levels.notice.spikeMultiple) / hz;
