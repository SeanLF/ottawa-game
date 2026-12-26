const STEP = 0.25, LOW = 1, REST = 8, WAIT = 45;
export interface Sharp { now: number; good: number; barred: number; tries: number }
export const begin = (most: number): Sharp => ({ now: Math.min(LOW, most), good: 0, barred: Number.POSITIVE_INFINITY, tries: 0 });
export const judge = (s: Sharp, fps: number, seconds: number, most: number, low = LOW): Sharp => {
  if (fps < 50 && s.now > low) return { now: Math.max(low, s.now - STEP), good: 0, barred: s.now, tries: s.tries + 1 };
  if (fps < 57) return { ...s, good: 0 };
  const good = s.good + seconds, next = Math.min(most, s.now + STEP), rest = next >= s.barred ? WAIT * Math.min(4, s.tries) : REST;
  return next > s.now && good > rest ? { ...s, now: next, good: 0 } : { ...s, good };
};
