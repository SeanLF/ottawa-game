export const MOVES = "me-4";
export const STEPS = ["walk", "run", "swift", "sprint"] as const;
type Step = (typeof STEPS)[number];
export type Side = "left" | "right";
type Still = "stand" | "look" | Side;
export type Name = Step | Still;
export type Acts = Record<Name, readonly number[]>;
export interface Gait {
  now: "go" | Still;
  old: "go" | Still;
  mix: number;
  rung: number;
  phase: number;
  at: Record<Still, number>;
  idle: number;
}
export interface Shown {
  a: Name;
  x: number;
  b: Name;
  y: number;
  k: number;
}

const FADE = 0.22,
  IDLE = 9,
  CLIMB = 6.5,
  MOST = 2.6,
  BEGINS = 0.31;
const LADDER = [
  [2, 0],
  [2.8, 1],
  [3.4, 1],
  [4.8, 2],
  [5.5, 2],
  [7.5, 3],
] as const;
export const rungOf = (speed: number): number => {
  const k = LADDER.findIndex(([v]) => speed < v);
  if (k < 0) return STEPS.length - 1;
  if (k === 0) return 0;
  const [[from, low], [to, high]] = [LADDER[k - 1], LADDER[k]];
  return low + ((high - low) * (speed - from)) / (to - from);
};
export const gait = (): Gait => ({
  now: "stand",
  old: "stand",
  mix: 0,
  rung: 0,
  phase: BEGINS,
  at: { stand: 0, look: 0, left: 0, right: 0 },
  idle: 0,
});
const smooth = (t: number): number => t * t * (3 - 2 * t),
  near = (g: Gait): Step => STEPS[Math.round(g.rung)],
  whole = (rung: number): boolean => Math.abs(rung - Math.round(rung)) < 1e-6;
const metres = (acts: Acts, step: Step): number => {
  const [, count, fps, own] = acts[step];
  return (own * count) / fps;
};
const round = (g: Gait, acts: Acts): number => {
  const low = Math.floor(g.rung),
    k = g.rung - low,
    a = metres(acts, STEPS[low]);
  return k ? a + (metres(acts, STEPS[low + 1]) - a) * k : a;
};
const towards = (from: number, to: number, most: number): number => from + Math.min(most, Math.max(-most, to - from));
export const pace = (
  g: Gait,
  acts: Acts,
  speed: number,
  high: boolean,
  dt: number,
  back = false,
  top = STEPS.length - 1,
  turn: { side: Side; t: number } | null = null,
): void => {
  g.idle = high || turn || speed > 0.3 ? 0 : g.idle + dt;
  if (g.idle > IDLE + acts.look[1] / acts.look[2]) g.idle = 0;
  g.rung = Math.min(g.rung, top);
  const goes = !high && speed >= (g.now === "go" ? 0.25 : 0.45),
    goal = Math.min(top, rungOf(speed)),
    still: Still = turn?.side ?? (g.idle > IDLE ? "look" : "stand");
  const next = goes || (g.now === "go" && !whole(g.rung)) ? "go" : still;
  if (next !== g.now) {
    if (next !== "go") g.at[next] = 0;
    else if (g.old !== "go" || !g.mix) {
      g.phase = BEGINS;
      g.rung = Math.round(goal);
    }
    g.old = g.now;
    g.now = next;
    g.mix = 1;
  }
  g.mix = Math.max(0, g.mix - dt / FADE);
  if (g.now === "go" && !g.mix) g.rung = towards(g.rung, goes ? goal : Math.round(g.rung), CLIMB * dt);
  g.phase = (((g.phase + (back ? -dt : dt) * Math.min(MOST, speed / round(g, acts))) % 1) + 1) % 1;
  for (const name of ["stand", "look"] as const) {
    const [, count, fps] = acts[name];
    g.at[name] = (g.at[name] + dt * fps) % count;
  }
  if (turn) g.at[turn.side] = turn.t * (acts[turn.side][1] - 1);
};
export const shown = (g: Gait, acts: Acts): Shown => {
  const one = (name: "go" | Still): [Name, number] => {
    const act = name === "go" ? near(g) : name;
    return [act, name === "go" ? (g.phase * acts[act][1]) % acts[act][1] : g.at[name]];
  };
  if (g.mix || g.now !== "go") {
    const [a, x] = one(g.now),
      [b, y] = one(g.old);
    return { a, x, b, y, k: smooth(g.mix) };
  }
  const [a, x] = one("go"),
    aside = g.rung - Math.round(g.rung);
  if (!aside) return { a, x, b: a, y: x, k: 0 };
  const b = STEPS[Math.round(g.rung) + Math.sign(aside)];
  return { a, x, b, y: (g.phase * acts[b][1]) % acts[b][1], k: smooth(Math.abs(aside)) };
};
