export interface Line { says: string; at?: number[] }
const NEAR = 700;
/** A true line about a place near him, or about the town when he is nowhere special; never the same one twice in a row. */
export const lineFor = (lines: readonly Line[], x: number, y: number, last: string, dice: number): string => {
  const far = ({ at }: Line) => (at ? Math.hypot(at[0] - x, at[1] - y) : Infinity), fresh = lines.filter(({ says }) => says !== last);
  const near = fresh.filter((l) => far(l) < NEAR).sort((a, b) => far(a) - far(b)).slice(0, 3), all = near.length ? near : fresh.filter(({ at }) => !at);
  return all[Math.floor(dice * all.length)]?.says ?? "";
};
const HERE = 0.06, SERVED = 0.14;
/** How far the bar is: the page itself has arrived when this runs, then the server answers, then the pieces of the city count. */
export const filled = (served: boolean, city: number): number => (city > 0 ? SERVED + (1 - SERVED) * Math.min(1, city) : served ? SERVED : HERE);
