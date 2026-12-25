export interface Track { x: number; y: number; since: number; until: number; side: 1 | -1 }
const STEP = 0.5, WAITS = 0.5, ROUND = 0.9, ASIDE = 1.9;
/** Whether somebody who runs gets anywhere. Without headway for half a second they go round, first to one side, then to the other. */
export const track = (was: Track | undefined, x: number, y: number, t: number, own: number): Track => {
  if (!was || t - was.since > 3) return { x, y, since: t, until: 0, side: own % 2 ? 1 : -1 };
  if (Math.hypot(x - was.x, y - was.y) > STEP) return { ...was, x, y, since: t };
  return t - was.since > WAITS && t >= was.until ? { x, y, since: t, until: t + ROUND, side: was.until ? (-was.side as 1 | -1) : was.side } : was;
};
export const veer = ({ until, side }: Track, t: number): number => (t < until ? side * ASIDE : 0);
