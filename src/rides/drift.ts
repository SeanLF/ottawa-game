import rules from "./drift.json" with { type: "json" };

export interface Sample {
  kind: string;
  speed: number;
  drift: number;
}
export interface Slide {
  kind: string;
  speed: number;
  much: number;
  fast: boolean;
}
export const sliding = (
  was: Slide | null,
  p: Sample | null,
  dt: number,
): { next: Slide | null; done?: { kind: string; much: number } } => {
  if (!p) return { next: null };
  const before = was?.kind === p.kind ? was : null;
  if (p.drift <= rules.drift)
    return {
      next: null,
      ...(before?.fast && before.much > rules.metres && { done: { kind: before.kind, much: before.much } }),
    };
  const fast = p.speed * 3.6 > rules.speed && (before?.fast ?? true),
    much = before && fast ? before.much + ((before.speed + p.speed) * dt) / 2 : 0;
  return { next: { kind: p.kind, speed: p.speed, much, fast } };
};

export const driftHint = (seconds: number, p: Sample | null): boolean =>
  seconds >= rules.hint.seconds && p?.kind === "car" && p.speed * 3.6 > rules.hint.speed && p.drift <= rules.drift;
export const driving = { seconds: 0, found: false, now: null as Sample | null, slide: null as Slide | null };
