import { MathUtils } from "three";
import { chance } from "../../base/core/hash-noise.ts";
import rows from "./mood.json" with { type: "json" };

export interface Mood {
  lids: number;
  mouth: number;
  jaw: number;
  round: number;
  brow: number;
  aside: number;
  up: number;
}
export interface Met {
  far: number;
  aside: number;
  up: number;
}
const { blink, darts, meets, talk } = rows,
  between = ([a, b]: readonly number[], t: number): number => a + (b - a) * t,
  most = (v: number, to: number): number => Math.max(-to, Math.min(to, v));
const shut = (since: number): number =>
  since < 0
    ? 0
    : since < blink.shuts
      ? MathUtils.smoothstep(since / blink.shuts, 0, 1)
      : 1 - MathUtils.smoothstep((since - blink.shuts - blink.stays) / blink.opens, 0, 1);
export const blinks = (t: number, seed: number): number => {
  const every = between(blink.every, chance(seed, 21)),
    at = t / every + chance(seed, 22),
    beat = Math.floor(at),
    since = (at - beat - 0.1 - 0.7 * chance(seed + beat * 17, 23)) * every;
  return Math.max(shut(since), chance(seed + beat * 17, 24) < blink.twice ? shut(since - blink.again) : 0);
};
const dart = (t: number, seed: number, which: number, most1: number): number => {
  const every = between(darts.every, chance(seed, 25)),
    at = t / every + chance(seed, 26),
    beat = Math.floor(at),
    spot = (n: number): number =>
      chance(seed + n * 13, 27) < darts.rests ? 0 : (chance(seed + n * 13, which) - 0.5) * 2 * most1;
  return (
    spot(beat - 1) + (spot(beat) - spot(beat - 1)) * MathUtils.smoothstep(((at - beat) * every) / darts.takes, 0, 1)
  );
};
export const attends = (t: number, seed: number, met: Met | null): boolean =>
  Boolean(
    met &&
      met.far < meets.far &&
      Math.abs(met.aside) < meets.turn &&
      chance(seed + 29 * Math.floor(t / meets.every + chance(seed, 30)), 31) < meets.share,
  );
export const moodOf = (t: number, seed: number, met: Met | null, talks: number, into: Mood): Mood => {
  const sees = met && attends(t, seed, met) ? met : null,
    smiles = sees && chance(seed, 32) < meets.smiles ? 0.35 * MathUtils.smoothstep(1 - sees.far / meets.far, 0, 1) : 0;
  into.aside = sees ? most(sees.aside, meets.most) + dart(t, seed, 28, 0.02) : dart(t, seed, 28, darts.aside);
  into.up = sees ? most(sees.up, meets.high) : dart(t, seed, 29, darts.up);
  into.lids = Math.min(1, Math.max(rows.wide, between(rows.lids, chance(seed, 33)) - 0.8 * into.up) + blinks(t, seed));
  into.mouth = between(rows.mouth, chance(seed, 34)) + smiles;
  into.brow = between(rows.brow, chance(seed, 35)) + 0.15 * talks * Math.sin(t * 1.7 + seed);
  into.jaw = into.round = 0;
  if (talks > 0) {
    const at = t * talk.beats * (0.85 + 0.3 * chance(seed, 36)),
      beat = Math.floor(at),
      own = (n: number, k: number): number => (chance(seed + n * 7, 37) < talk.quiet ? 0 : chance(seed + n * 7, k)),
      wave = Math.sin((at - beat) * Math.PI) ** 2;
    into.jaw = talks * talk.jaw * wave * (0.35 + 0.65 * own(beat, 38));
    into.round = talks * talk.round * Math.max(0, own(beat, 39) - 0.45) * wave;
  }
  return into;
};
