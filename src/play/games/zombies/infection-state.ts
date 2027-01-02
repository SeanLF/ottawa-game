import type { Fall } from "./death-animations.ts";
import { type Act, long } from "./zombie-animations.ts";

export type State = "calm" | "flees" | "bitten" | "turning" | "zombie" | "down" | "cured" | "hurt";
export interface Soul {
  state: State;
  since: number;
  until: number;
  lay?: true;
  upright?: true;
}
export interface Happens {
  t: number;
  fear: boolean;
  bite: boolean;
  shot: boolean;
  cures: boolean;
  gentle?: boolean;
  steady?: boolean;
  spared: boolean;
  calms: number;
  turns: number;
}
export { long };

const LIES = 1.1,
  HEALS = long("backs") + LIES + long("wake"),
  KNEELS = long("wake") / 2;
export const CALM: Soul = { state: "calm", since: 0, until: 0 };
const to = (state: State, since: number, lasts = Infinity): Soul => ({ state, since, until: since + lasts });
export const next = (
  soul: Soul,
  { t, fear, bite, shot, cures, gentle, steady, spared, calms, turns }: Happens,
): Soul => {
  switch (soul.state) {
    case "calm":
    case "flees":
      if (bite && !spared) return to("bitten", t, long("bitten"));
      if (shot && !spared && !gentle) return to("hurt", t);
      if (fear && !steady) return soul.state === "flees" ? { ...soul, until: t + calms } : to("flees", t, calms);
      return soul.state === "flees" && (steady || t >= soul.until) ? to("calm", t) : soul;
    case "bitten":
      return t >= soul.until ? to("turning", soul.until, turns) : soul;
    case "turning":
      return t >= soul.until ? to("zombie", soul.until) : soul;
    case "zombie":
      if (!shot) return soul;
      if (gentle) return { ...to("cured", t, 0), upright: true };
      return cures ? to("cured", t, HEALS) : to("down", t);
    case "cured":
      return t >= soul.until ? to("flees", soul.until, calms) : soul;
    case "hurt":
      return bite && !spared ? { ...to("turning", t, turns + KNEELS), lay: true } : soul;
    case "down":
      return soul;
  }
};
export const pallor = ({ state, since, until, upright }: Soul, t: number): number =>
  state === "zombie" || state === "down"
    ? 1
    : state === "turning"
      ? 0.15 + 0.85 * Math.min(1, (t - since) / (until - since))
      : state === "cured" && !upright
        ? 1 - Math.max(0, Math.min(1, (t - since - long("backs")) / LIES))
        : 0;
const FALL = 1.05,
  SOON = 0.05;
export interface Petted {
  act: "fall";
  since: number;
  back?: boolean;
}
export const petted = ({ state, since, until }: Soul, t: number): Petted | null => {
  if (state === "bitten" || state === "down") return { act: "fall", since };
  if (state === "turning") return { act: "fall", since: since - FALL - SOON };
  if (state === "zombie") return t - since < FALL ? { act: "fall", since, back: true } : null;
  if (state === "cured")
    return t < until - FALL ? { act: "fall", since } : { act: "fall", since: until - FALL, back: true };
  return null;
};
export const posed = (
  { state, since, lay, upright }: Soul,
  t: number,
  fall: Fall = "backs",
): { act: Act; since: number } | null => {
  const age = t - since;
  if (state === "bitten") return { act: "bitten", since };
  if (state === "hurt") return age < long("struck") ? { act: "struck", since } : { act: "holds", since };
  if (state === "turning") return { act: lay && age < KNEELS ? "wake" : "turning", since };
  if (state === "zombie") return age < long("rise") ? { act: "rise", since } : null;
  if (state === "down") return age < long(fall) ? { act: fall, since } : { act: `${fall}-lies`, since };
  if (state === "cured" && !upright)
    return age < long("backs")
      ? { act: "backs", since }
      : age < long("backs") + LIES
        ? { act: "backs-lies", since }
        : { act: "wake", since: since + long("backs") + LIES };
  return null;
};
