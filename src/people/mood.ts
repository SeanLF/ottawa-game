import { toss } from "./clothes.ts";
import rows from "./mood.json" with { type: "json" };

/** What a face does at one moment: `lids` closed, `mouth` up or down at its corners, `jaw` open, lips `round`, `brow` up or down, and the eyes `aside` (to the left of the one who looks) and `up`, in radians. */
export interface Mood {
  lids: number;
  mouth: number;
  jaw: number;
  round: number;
  brow: number;
  aside: number;
  up: number;
}
/** Somebody to look at: how far, how far to the left of where the head points, and how much higher his eyes are, both in radians. */
export interface Met {
  far: number;
  aside: number;
  up: number;
}
const { blink, darts, meets, talk } = rows,
  between = ([a, b]: readonly number[], t: number): number => a + (b - a) * t,
  most = (v: number, to: number): number => Math.max(-to, Math.min(to, v)),
  ease = (t: number): number => {
    const k = Math.min(1, Math.max(0, t));
    return k * k * (3 - 2 * k);
  };
const shut = (since: number): number =>
  since < 0
    ? 0
    : since < blink.shuts
      ? ease(since / blink.shuts)
      : 1 - ease((since - blink.shuts - blink.stays) / blink.opens);
/** How far the lids are down for a blink. Everybody has a rhythm of his own, and now and then blinks twice. */
export const blinks = (t: number, seed: number): number => {
  const every = between(blink.every, toss(seed, 21)),
    at = t / every + toss(seed, 22),
    beat = Math.floor(at),
    since = (at - beat - 0.1 - 0.7 * toss(seed + beat * 17, 23)) * every;
  return Math.max(shut(since), toss(seed + beat * 17, 24) < blink.twice ? shut(since - blink.again) : 0);
};
/** Small jumps of the eyes: they rest on one thing, and are on the next at once. */
const dart = (t: number, seed: number, which: number, most1: number): number => {
  const every = between(darts.every, toss(seed, 25)),
    at = t / every + toss(seed, 26),
    beat = Math.floor(at),
    spot = (n: number): number =>
      toss(seed + n * 13, 27) < darts.rests ? 0 : (toss(seed + n * 13, which) - 0.5) * 2 * most1;
  return spot(beat - 1) + (spot(beat) - spot(beat - 1)) * ease(((at - beat) * every) / darts.takes);
};
/** How much somebody attends to whoever is before him: he looks for a while, and then away again. */
export const attends = (t: number, seed: number, met: Met | null): boolean =>
  Boolean(
    met &&
      met.far < meets.far &&
      Math.abs(met.aside) < meets.turn &&
      toss(seed + 29 * Math.floor(t / meets.every + toss(seed, 30)), 31) < meets.share,
  );
export const moodOf = (t: number, seed: number, met: Met | null, talks: number, into: Mood): Mood => {
  const sees = met && attends(t, seed, met) ? met : null,
    smiles = sees && toss(seed, 32) < meets.smiles ? 0.35 * ease(1 - sees.far / meets.far) : 0;
  into.aside = sees ? most(sees.aside, meets.most) + dart(t, seed, 28, 0.02) : dart(t, seed, 28, darts.aside);
  into.up = sees ? most(sees.up, meets.high) : dart(t, seed, 29, darts.up);
  // the lids go with the eyes, down and up, or the one who looks up shows nothing but white
  into.lids = Math.min(1, Math.max(rows.wide, between(rows.lids, toss(seed, 33)) - 0.8 * into.up) + blinks(t, seed));
  into.mouth = between(rows.mouth, toss(seed, 34)) + smiles;
  into.brow = between(rows.brow, toss(seed, 35)) + 0.15 * talks * Math.sin(t * 1.7 + seed);
  into.jaw = into.round = 0;
  if (talks > 0) {
    const at = t * talk.beats * (0.85 + 0.3 * toss(seed, 36)),
      beat = Math.floor(at),
      own = (n: number, k: number): number => (toss(seed + n * 7, 37) < talk.quiet ? 0 : toss(seed + n * 7, k)),
      wave = Math.sin((at - beat) * Math.PI) ** 2;
    into.jaw = talks * talk.jaw * wave * (0.35 + 0.65 * own(beat, 38));
    into.round = talks * talk.round * Math.max(0, own(beat, 39) - 0.45) * wave;
  }
  return into;
};
