export interface Track {
  x: number;
  y: number;
  since: number;
  until: number;
  side: 1 | -1;
  tries: number;
  shut: number;
}
const STEP = 0.5,
  WAITS = 0.5,
  ROUND = 0.9,
  ASIDE = 1.9,
  SETTLES = 3,
  ENOUGH = 2,
  BACK = 5;
/** Whether somebody who runs gets anywhere. Without headway for half a second they go round, first to one side, then to the other; after that their way is shut. */
export const track = (was: Track | undefined, x: number, y: number, t: number, own: number): Track => {
  if (!was || t - was.since > SETTLES)
    return { x, y, since: t, until: 0, side: own % 2 ? 1 : -1, tries: 0, shut: was?.shut ?? -Infinity };
  if (Math.hypot(x - was.x, y - was.y) > STEP)
    return { ...was, x, y, since: t, tries: t - was.until > SETTLES ? 0 : was.tries };
  if (t - was.since <= WAITS || t < was.until) return was;
  if (was.tries === ENOUGH) return { ...was, x, y, since: t, until: t, tries: 0, shut: t };
  return {
    ...was,
    x,
    y,
    since: t,
    until: t + ROUND,
    side: was.tries ? (-was.side as 1 | -1) : was.side,
    tries: was.tries + 1,
  };
};
export const veer = ({ until, side }: Track, t: number): number => (t < until ? side * ASIDE : 0);
export const closed = ({ shut }: Track, t: number): boolean => shut === t;
/** After a closed way the only way out leads back, past whatever they flee from. */
export const passing = (way: Track | undefined, t: number): boolean => !!way && t < way.shut + BACK;
