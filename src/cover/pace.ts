import { z } from "zod";

const STEPS = 20,
  MOST = 0.97,
  EARLY = 1000,
  SLOWEST = 3,
  QUICKEST = 0.4,
  JUMP = 4;
const curve = z.array(z.number().nonnegative()).length(STEPS + 1);
export type Curve = z.infer<typeof curve>;
export const kept = z.object({ build: z.string(), runs: z.record(z.string(), curve) });
export type Kept = z.infer<typeof kept>;
export const read = (text: string | null): Kept | null => {
  try {
    const { build, runs } = kept.parse(JSON.parse(text ?? "null")),
      next: Kept = { build, runs: {} };
    for (const kind of ["same", "new"]) {
      const run = runs[kind] ?? runs[`gpu ${kind}`];
      if (run) next.runs[kind] = run;
    }
    return Object.keys(next.runs).length ? next : null;
  } catch {
    return null;
  }
};
export const kindOf = (was: Kept | null, build: string): string => (was?.build === build ? "same" : "new");
export const pastOf = (was: Kept | null, kind: string): Curve | null =>
  was?.runs[kind] ?? (kind.endsWith("same") ? (was?.runs[kind.replace("same", "new")] ?? null) : null);
export const stepOf = (share: number): number => Math.min(STEPS - 1, Math.floor(share * STEPS));
export const keeps = (was: Kept | null, build: string, kind: string, made: Curve): Kept => ({
  build,
  runs: { ...was?.runs, [kind]: made },
});

export const recorder = () => {
  const at: number[] = [];
  return {
    mark: (share: number, ms: number): void => {
      while (at.length < STEPS && share >= at.length / STEPS) at.push(ms);
    },
    done: (ms: number): Curve => [...at, ...Array.from({ length: STEPS + 1 - at.length }, () => ms)],
  };
};

export interface Guess {
  left: number;
  share: number;
}
export const guess = (past: Curve, share: number, since: number, now: number): Guess => {
  const k = stepOf(share),
    all = past[STEPS],
    reached = past[k],
    then = Math.min(reached + since, past[k + 1]),
    trust = Math.min(1, (2 * then) / (all || 1)),
    pace = then > EARLY ? Math.min(SLOWEST, Math.max(QUICKEST, now / then)) : 1,
    left = Math.max(0, all - then) * (1 + (pace - 1) * trust);
  return { left, share: Math.min(MOST, now / (now + left || 1)) };
};
export const seconds = (left: number, said: number | null): number => {
  const next = Math.ceil(left / 1000),
    tidy = next > 10 ? Math.ceil(next / 5) * 5 : next;
  return said !== null && tidy > said && tidy < said + JUMP ? said : tidy;
};
export const told = (left: number | null, fresh: boolean, known: boolean): string => {
  if (left === null) return known && fresh ? "New version, so this takes longer" : "The first time takes the longest";
  if (left <= 1) return "Almost there";
  const long = left > 50 ? "About a minute left" : `About ${left} seconds left`;
  return fresh ? `New version. ${long}` : long;
};
