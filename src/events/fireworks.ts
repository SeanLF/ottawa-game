import table from "./fireworks.json" with { type: "json" };

export type Kind = keyof typeof table.kinds;
type Colour = readonly [number, number, number];
/** One shell: `leaves` the water, opens at `opens`, both in seconds of the show, at x, y and `high` metres over the sea. The stars begin in one colour and end in the other. */
export interface Shell {
  leaves: number;
  opens: number;
  x: number;
  y: number;
  high: number;
  kind: Kind;
  from: Colour;
  to: Colour;
  size: number;
  seed: number;
}
export const LASTS = table.lasts,
  WATER = table.water,
  KINDS = Object.keys(table.kinds) as Kind[],
  LONGEST = Math.max(...Object.values(table.kinds).map((k) => k.burns));
const own = (n: number): number => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const among = ([a, b]: number[], share: number): number => a + (b - a) * share;
/** A shell needs longer to a greater height. */
const climbs = (up: number): number => 0.9 + up / 170;
const SITES = Object.values(table.sites);
/** All shells of the evening in the order in which they open, worked out from the acts: the same for everybody, and the same at both sites but for a hair's breadth. */
export const score: readonly Shell[] = SITES.flatMap((site, q) =>
  table.acts.flatMap((act, n) =>
    Array.from({ length: Math.ceil((act.to - act.from) / act.every) }, (_, k) => {
      const lot = n * 100 + k,
        up = among(act.high, own(lot + 0.1)),
        tint = act.tints[k % act.tints.length],
        colour = (name: string): Colour => table.colours[name as keyof typeof table.colours] as unknown as Colour,
        first = Math.floor(own(lot + 0.2) * site.length),
        spots = act.pair ? [k % 2, site.length - 1 - (k % 2)] : [first];
      return spots.map((spot, side): Shell => {
        const [x, y] = site[spot],
          leaves = act.from + k * act.every + own(lot + side * 0.37 + q * 0.31) * 0.25;
        return {
          leaves,
          opens: leaves + climbs(up),
          x: x + (own(lot + side + 0.4) - 0.5) * 30,
          y: y + (own(lot + side + 0.5) - 0.5) * 12,
          high: WATER + up,
          kind: act.kinds[Math.floor(own(lot + 0.6) * act.kinds.length)] as Kind,
          from: colour(tint[0]),
          to: colour(tint[1]),
          size: among(act.size, own(lot + side * 0.13 + 0.7)),
          seed: own(lot + side + 0.8 + q * 0.13),
        };
      });
    }).flat(),
  ),
).sort((a, b) => a.opens - b.opens);
export const burns = ({ kind }: Shell): number => table.kinds[kind].burns;
/** What is in the air at this second. */
export const inAir = (t: number): Shell[] => score.filter((s) => t >= s.leaves && t < s.opens + burns(s));
/** How brightly a shell lights the city: a flash that is soon over, and the glow of its stars. */
export const shines = (s: Shell, t: number): number => {
  const age = t - s.opens;
  return age < 0 ? 0 : s.size * (Math.exp(-age * 5) + 0.22 * Math.max(0, 1 - age / burns(s)));
};
