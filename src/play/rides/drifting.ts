import { type Step, stepIn } from "../../base/core/frame-phases.ts";
import { happen } from "../../base/core/game-events.ts";
import rules from "./drifting.json" with { type: "json" };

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

export const drifting = <R extends string>({
  still,
  open,
  pose,
  seated,
  engined,
}: {
  still: boolean;
  open: () => boolean;
  pose: () => { ride: R | null; trips: unknown; stands: unknown; speed: number; drift: number; sits: unknown };
  seated: () => unknown;
  engined: (ride: R) => unknown;
}): Step =>
  stepIn("move", "drift", ({ dt }) => {
    if (still || !open()) return;
    const { ride, trips, stands, speed, drift, sits } = pose();
    const p = ride && engined(ride) && !trips && !sits && stands && !seated() ? { kind: ride, speed, drift } : null;
    driving.now = p;
    if (p?.kind === "car" && speed > 0) driving.seconds += dt;
    const { next, done } = sliding(driving.slide, p, dt);
    driving.slide = next;
    if (next?.fast && next.much > 0) driving.found = true;
    if (done) happen("drifted", done.kind, done.much);
  });
