import { ACTS, type Act } from "./poses.ts";

export type State = "calm" | "flees" | "bitten" | "turning" | "zombie" | "down";
export interface Soul { state: State; since: number; until: number }
export interface Happens { t: number; fear: boolean; bite: boolean; shot: boolean; spared: boolean; calms: number; turns: number }
export const long = (act: Act): number => (ACTS[act].frames - 1) / ACTS[act].fps;
export const CALM: Soul = { state: "calm", since: 0, until: 0 };
const to = (state: State, since: number, lasts = Infinity): Soul => ({ state, since, until: since + lasts });
export const next = (soul: Soul, { t, fear, bite, shot, spared, calms, turns }: Happens): Soul => {
  switch (soul.state) {
    case "calm":
    case "flees":
      if (bite && !spared) return to("bitten", t, long("bitten"));
      if (fear) return soul.state === "flees" ? { ...soul, until: t + calms } : to("flees", t, calms);
      return soul.state === "flees" && t >= soul.until ? to("calm", t) : soul;
    case "bitten": return t >= soul.until ? to("turning", soul.until, turns) : soul;
    case "turning": return t >= soul.until ? to("zombie", soul.until) : soul;
    case "zombie": return shot ? to("down", t) : soul;
    case "down": return soul;
  }
};
export const pallor = ({ state, since, until }: Soul, t: number): number => (state === "zombie" || state === "down" ? 1 : state === "turning" ? 0.15 + 0.85 * Math.min(1, (t - since) / (until - since)) : 0);
export const posed = ({ state, since }: Soul, t: number): { act: Act; since: number } | null => {
  const age = t - since;
  if (state === "bitten") return { act: "bitten", since };
  if (state === "turning") return { act: "turning", since };
  if (state === "zombie") return age < long("rise") ? { act: "rise", since } : null;
  if (state === "down") return age < long("drop") ? { act: "drop", since } : { act: "lie", since };
  return null;
};
