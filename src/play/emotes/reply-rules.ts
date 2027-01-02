import { pick } from "../../base/city-styles/city.ts";
import { fraction } from "../../base/core/hash-noise.ts";
import rules from "./crowd-replies.json" with { type: "json" };

export const acts = rules.acts;
export type Does = keyof typeof acts;
export const long = (does: Does): number => acts[does].frames / acts[does].fps;
export interface Spot {
  x: number;
  y: number;
}
export interface Other extends Spot {
  face: number;
  own: number;
  child: boolean;
  spared: boolean;
  officer: boolean;
}
const seen = (from: Spot, look: number, to: Spot): { far: number; ahead: number } => {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    far = Math.hypot(dx, dy);
  return { far, ahead: (dx * Math.cos(look) + dy * Math.sin(look)) / (far || 1) };
};
export const answer = (
  says: "wave" | "rude",
  him: Spot & { look: number },
  p: Other,
): { does: Does; after: number } | null => {
  const row = rules[says],
    { far, ahead } = seen(him, him.look, p),
    sees = seen(p, p.face, him).ahead,
    after = rules.soon[0] + (rules.soon[1] - rules.soon[0]) * fraction(p.own, 0.6180339887),
    toss = fraction(p.own, 0.7548776662);
  if (far > row.far || ahead < row.ahead || p.child) return null;
  if (says === "wave")
    return sees > rules.wave.sees && !p.officer && toss < rules.wave.back ? { does: "greets", after } : null;
  if (p.spared || sees < rules.rude.sees) return null;
  return {
    does: p.officer
      ? "refuses"
      : toss < rules.rude.shocked
        ? "shocked"
        : toss < rules.rude.shocked + rules.rude.fist
          ? "fist"
          : "looks",
    after,
  };
};
export const honker = <T extends Spot>(him: Spot & { look: number }, rides: readonly T[]): T | null =>
  rides
    .map((r) => ({ r, ...seen(him, him.look, r) }))
    .filter(({ far, ahead }) => far < rules.honks.far && ahead > rules.honks.ahead)
    .sort((a, b) => a.far - b.far)[0]?.r ?? null;
export const word = (style: string, own: number, turn: number): string | null => {
  const all = pick(rules.words, style)!;
  return fraction(own, 0.5698402909) < rules.wave.word ? all[turn % all.length] : null;
};
