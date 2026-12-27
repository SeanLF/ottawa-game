const SHARE = 6,
  LEAST = 60,
  SETTLES = 500,
  STIRS = 4000;
/** Behind a page that lets some of the city through, the city takes at most one part in seven of the time, so that a slow machine has the rest for the page. Behind the menu, which has a still picture of it, it stands still, but for a while after something about it was changed. */
export const behind = () => {
  let due = 0,
    stirred = -STIRS;
  return {
    rests: (now: number, covered: boolean, pictured = false): boolean => {
      if (!covered) due = now + SETTLES;
      return covered && (now < due || (pictured && now - stirred > STIRS));
    },
    took: (now: number, ms: number): void => {
      due = Math.max(due, now + ms + Math.max(LEAST, ms * SHARE));
    },
    stirs: (now: number): void => {
      stirred = now;
    },
  };
};
