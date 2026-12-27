/** Waves of whoever comes, with quiet between them. `n` counts from 0; `comes` is true in the one moment in which the next one starts. */
export interface Waves {
  n: number;
  phase: "fight" | "rest" | "won";
  since: number;
}
export const first = (t: number): Waves => ({ n: 0, phase: "fight", since: t });
export const waves = (
  was: Waves,
  /** How many of this one are still there. */ left: number,
  t: number,
  { many, rests }: { many: number; rests: number },
): { now: Waves; comes: boolean } => {
  if (was.phase === "fight" && left === 0)
    return { now: { n: was.n, phase: was.n + 1 >= many ? "won" : "rest", since: t }, comes: false };
  if (was.phase === "rest" && t - was.since >= rests)
    return { now: { n: was.n + 1, phase: "fight", since: t }, comes: true };
  return { now: was, comes: false };
};
