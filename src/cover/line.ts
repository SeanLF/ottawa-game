export interface Line {
  says: string;
  at?: number[];
}
const NEAR = 700,
  /** How often it is about the place, when there is something to say about it. */ HERE_SHARE = 0.55;
/** A line about a place near him, or about the town, a tip or a remark; never the same one twice in a row. */
export const lineFor = (lines: readonly Line[], x: number, y: number, last: string, dice: number): string => {
  const far = ({ at }: Line) => (at ? Math.hypot(at[0] - x, at[1] - y) : Infinity),
    fresh = lines.filter(({ says }) => says !== last);
  const near = fresh.filter((l) => far(l) < NEAR).sort((a, b) => far(a) - far(b)),
    town = fresh.filter(({ at }) => !at),
    all = dice < HERE_SHARE && near.length ? near : town,
    own = near.length ? (dice < HERE_SHARE ? dice / HERE_SHARE : (dice - HERE_SHARE) / (1 - HERE_SHARE)) : dice;
  return (all.length ? all : near)[Math.floor(own * (all.length || near.length))]?.says ?? "";
};
const HERE = 0.06,
  SERVED = 0.14;
/** How far the bar is: the page itself has arrived when this runs, then the server answers, then the pieces of the city count. */
export const filled = (served: boolean, city: number): number =>
  city > 0 ? SERVED + (1 - SERVED) * Math.min(1, city) : served ? SERVED : HERE;
