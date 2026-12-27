const NEAR = 15.5,
  FIGHT = 16.6,
  FAR = 13,
  STEP = 0.8,
  SLOW = 3,
  JUMP = 60,
  SPEEDS = 1.2,
  EASES = 1.4,
  STARTS = 0.15,
  ENDS = 0.02;
/** How close the small map looks at a speed in metres a second: a corner on foot, a quarter on a bike, the whole town in flight, and closer where a game is close round him. */
export const zoomAt = (speed: number, close = false): number =>
  Math.max(FAR, (close ? FIGHT : NEAR) - STEP * Math.log2(1 + speed / SLOW));
/** Follows his speed with the zoom of the small map. What he zooms himself stays on top of it. */
export const reach = () => {
  let speed = 0,
    px = NaN,
    py = NaN,
    was: number | null = null,
    own = 0,
    moves = false;
  return {
    /** Another view had the map: go on from wherever it stands. */
    rest: (): void => {
      was = null;
    },
    /** The zoom to set now, or null when nothing has to change. */
    step: (dt: number, x: number, y: number, zoom: number, close = false): number | null => {
      const gone = Math.hypot(x - px, y - py);
      px = x;
      py = y;
      if (dt > 0 && gone < JUMP) speed += (gone / dt - speed) * (1 - Math.exp(-dt / SPEEDS));
      if (was !== null && Math.abs(zoom - was) > 1e-3) own += zoom - was;
      was = zoom;
      const off = zoomAt(speed, close) + own - zoom;
      moves = Math.abs(off) > (moves ? ENDS : STARTS);
      return moves ? (was = zoom + off * (1 - Math.exp(-dt / EASES))) : null;
    },
  };
};
