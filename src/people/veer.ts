export interface Track { x: number; y: number; since: number; until: number; side: 1 | -1; tries: number }
const STEP = 0.5, WAITS = 0.5, ROUND = 0.9, ASIDE = 1.9, SETTLES = 3, ENOUGH = 2;
/** Whether somebody who runs gets anywhere. Without headway for half a second they go round, first to one side, then to the other; after that their way is closed. */
export const track = (was: Track | undefined, x: number, y: number, t: number, own: number): Track => {
  if (!was || t - was.since > SETTLES) return { x, y, since: t, until: 0, side: own % 2 ? 1 : -1, tries: 0 };
  if (Math.hypot(x - was.x, y - was.y) > STEP) return { ...was, x, y, since: t, tries: t - was.until > SETTLES ? 0 : was.tries };
  return t - was.since > WAITS && t >= was.until ? { x, y, since: t, until: t + ROUND, side: was.tries ? (-was.side as 1 | -1) : was.side, tries: (was.tries % (ENOUGH + 1)) + 1 } : was;
};
export const veer = ({ until, side }: Track, t: number): number => (t < until ? side * ASIDE : 0);
export const closed = ({ since, tries }: Track, t: number): boolean => since === t && tries > ENOUGH;
