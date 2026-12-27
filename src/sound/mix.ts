import mix from "./mix.json" with { type: "json" };

const { music, snow, wears } = mix;
/** What is left of a sound that goes round and round, so many seconds after it began: it tells something once, and then only that it is still there. */
export const worn = (since: number, to = wears.to): number =>
  to + (1 - to) * Math.exp(-Math.max(0, since - wears.after) / wears.over);
/** How much snow lies on the ground now, 0 to 1. */
export const lies = { snow: 0 };
/** What is left of a sound from so many metres away, and how far up it still reaches: snow swallows the far ones and the high part of them first. */
export const carried = (far: number, white = lies.snow): { loud: number; high: number } => {
  const share = white * Math.max(0, Math.min(1, (far - snow.from) / (snow.to - snow.from)));
  return { loud: 1 - share * (1 - snow.keeps), high: 1 - share * (1 - snow.dulls) };
};
export const under = music.share,
  first = music.first;
/** Seconds without a song after one has ended. */
export const rest = (luck: number): number => music.rests[0] + (music.rests[1] - music.rests[0]) * luck;
