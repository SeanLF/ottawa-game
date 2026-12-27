/** His walk, his three runs and his turns on the spot, see runs.mjs. Whoever draws him from these rows reads this file. */
export const MOVES = "me-4";
export const STEPS = ["walk", "run", "swift", "sprint"] as const;
type Step = (typeof STEPS)[number];
export type Side = "left" | "right";
/** On one spot: he stands, looks around, or steps round to a side. */
type Still = "stand" | "look" | Side;
export type Name = Step | Still;
export type Acts = Record<Name, readonly number[]>;
/** `rung` is where he is between the four ways to go, and `phase` how much of a round of two steps is done: all four are recorded in step, so it holds for each. `mix` is how much of `old` is still seen. */
export interface Gait {
  now: "go" | Still;
  old: "go" | Still;
  mix: number;
  rung: number;
  phase: number;
  at: Record<Still, number>;
  idle: number;
}
/** Two acts, the picture each is at, and the share of the second. */
export interface Shown {
  a: Name;
  x: number;
  b: Name;
  y: number;
  k: number;
}

const FADE = 0.22,
  IDLE = 9,
  /** Rungs a second. */ CLIMB = 6.5,
  /** Rounds a second; faster than that no legs go. */ MOST = 2.6,
  /** His feet are side by side, and one swings ahead. */ BEGINS = 0.31;
/** At which speed in m/s he is on which rung. Between a brisk walk and a jog little is mixed, because half a walk and half a jog is neither. */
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
/** How far a round of two steps takes him. */
const round = (g: Gait, acts: Acts): number => {
  const low = Math.floor(g.rung),
    k = g.rung - low,
    a = metres(acts, STEPS[low]);
  return k ? a + (metres(acts, STEPS[low + 1]) - a) * k : a;
};
const towards = (from: number, to: number, most: number): number => from + Math.min(most, Math.max(-most, to - from));
/** `top` is the highest rung that whoever draws him has pictures of, `turn` a step round while he stands. */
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
  /** Only two acts are ever seen at once, so he comes to a whole rung before he begins to stand. */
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
/** What is seen of it: while he starts or stops one act goes over into the other, and on his way two neighbours on the ladder are mixed. */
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
