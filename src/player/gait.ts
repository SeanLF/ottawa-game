export type Name = "walk" | "run" | "stand" | "look" | "ride";
export interface Gait { now: Name; old: Name; mix: number; at: Record<Name, number>; idle: number }
const FADE = 0.22, IDLE = 9;
export const gait = (): Gait => ({ now: "stand", old: "stand", mix: 0, at: { walk: 0, run: 0, stand: 0, look: 0, ride: 0 }, idle: 0 });
export const wanted = (g: Gait, speed: number, riding: boolean, high: boolean): Name => {
  if (riding) return "ride";
  if (high || speed < (g.now === "walk" || g.now === "run" ? 0.25 : 0.45)) return g.idle > IDLE ? "look" : "stand";
  return speed > (g.now === "run" ? 2.5 : 3) ? "run" : "walk";
};
export const pace = (g: Gait, acts: Record<Name, readonly number[]>, speed: number, riding: boolean, high: boolean, dt: number): void => {
  g.idle = riding || high || speed > 0.3 ? 0 : g.idle + dt;
  if (g.idle > IDLE + acts.look[1] / acts.look[2]) g.idle = 0;
  const next = wanted(g, speed, riding, high);
  if (next !== g.now) {
    if (acts[next][3] && acts[g.now][3]) g.at[next] = (g.at[g.now] / acts[g.now][1]) % 1 * acts[next][1]; else if (!acts[next][3]) g.at[next] = 0;
    g.old = g.now;
    g.now = next;
    g.mix = 1;
  }
  g.mix = Math.max(0, g.mix - dt / FADE);
  for (const name of new Set([g.now, g.old])) { const [, count, fps, own] = acts[name]; g.at[name] = (g.at[name] + dt * fps * (own ? Math.min(2.1, speed / own) : 1)) % count; }
};
