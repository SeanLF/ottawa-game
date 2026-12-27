import { pick } from "../cities/city.ts";
import rules from "./answers.json" with { type: "json" };

export const acts = rules.acts;
export type Does = keyof typeof acts;
/** Seconds that it lasts. */
export const long = (does: Does): number => acts[does].frames / acts[does].fps;
export interface Spot {
  x: number;
  y: number;
}
/** Somebody who may have seen it. A child, or somebody in religious dress, has nothing to do with a finger; an officer only shakes the head, and a sentry never moves. */
export interface Other extends Spot {
  face: number;
  own: number;
  child: boolean;
  spared: boolean;
  officer: boolean;
}
const luck = (own: number, salt: number): number => (own * salt) % 1;
/** How far off it is, and how far ahead of `from` it lies: 1 straight ahead, -1 behind. */
const seen = (from: Spot, look: number, to: Spot): { far: number; ahead: number } => {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    far = Math.hypot(dx, dy);
  return { far, ahead: (dx * Math.cos(look) + dy * Math.sin(look)) / (far || 1) };
};
/** What this one does about it, and how many seconds later, or null. */
export const answer = (
  says: "wave" | "rude",
  him: Spot & { look: number },
  p: Other,
): { does: Does; after: number } | null => {
  const row = rules[says],
    { far, ahead } = seen(him, him.look, p),
    sees = seen(p, p.face, him).ahead,
    after = rules.soon[0] + (rules.soon[1] - rules.soon[0]) * luck(p.own, 0.6180339887),
    toss = luck(p.own, 0.7548776662);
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
/** The driver nearest to it in front of him, or null. */
export const honker = <T extends Spot>(him: Spot & { look: number }, rides: readonly T[]): T | null =>
  rides
    .map((r) => ({ r, ...seen(him, him.look, r) }))
    .filter(({ far, ahead }) => far < rules.honks.far && ahead > rules.honks.ahead)
    .sort((a, b) => a.far - b.far)[0]?.r ?? null;
/** Every so often the first one who waves back says something. */
export const word = (style: keyof typeof rules.words, own: number, turn: number): string | null => {
  const all = pick(rules.words, style)!;
  return luck(own, 0.5698402909) < rules.wave.word ? all[turn % all.length] : null;
};
