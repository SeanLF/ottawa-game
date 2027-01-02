const SHARE = 6,
  LEAST = 60,
  SETTLES = 500,
  STIRS = 4000;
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
