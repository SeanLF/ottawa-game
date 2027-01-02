import mix from "./mix-rules.json" with { type: "json" };

const { music, snow, wears } = mix;
export const worn = (since: number, to = wears.to): number =>
  to + (1 - to) * Math.exp(-Math.max(0, since - wears.after) / wears.over);
export const lies = { snow: 0 };
export const carried = (far: number, white = lies.snow): { loud: number; high: number } => {
  const share = white * Math.max(0, Math.min(1, (far - snow.from) / (snow.to - snow.from)));
  return { loud: 1 - share * (1 - snow.keeps), high: 1 - share * (1 - snow.dulls) };
};
export const under = music.share,
  first = music.first;
export const rest = (luck: number): number => music.rests[0] + (music.rests[1] - music.rests[0]) * luck;
