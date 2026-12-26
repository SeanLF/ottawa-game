const SHARE = 6, LEAST = 60, SETTLES = 500;
/** Behind a full page of the menu the city takes at most one part in seven of the time, so that a slow machine has the rest for the menu. */
export const behind = () => {
  let due = 0;
  return {
    rests: (now: number, covered: boolean): boolean => { if (!covered) due = now + SETTLES; return covered && now < due; },
    took: (now: number, ms: number): void => { due = Math.max(due, now + ms + Math.max(LEAST, ms * SHARE)); },
  };
};
