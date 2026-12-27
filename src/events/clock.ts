/** A show begins at an hour of its day and lasts some seconds. */
export interface Show {
  days: readonly (readonly number[])[];
  from: number;
  lasts: number;
}
export interface Hour {
  month: number;
  day: number;
  hour: number /** The city follows the real clock. */;
  now: boolean;
}
const HELD = 0.25,
  PAUSE = 40;
/** By the real clock everybody sees the same second of it. An hour that he has chosen stands still: then it begins when he comes, `held` seconds ago, and again after a pause. Null when there is no show. */
export const secondOf = (
  { days, from, lasts }: Show,
  { month, day, hour, now }: Hour,
  held: number,
  past: number,
): number | null => {
  if (!days.some(([m, d]) => m === month && d === day)) return null;
  if (now) {
    const t = (Math.floor(hour) - from) * 3600 + past;
    return t >= 0 && t < lasts ? t : null;
  }
  return hour > from - 0.01 && hour < from + HELD ? (held + (hour - from) * 3600) % (lasts + PAUSE) : null;
};
/** How much of this hour is over, in seconds: Ottawa is whole hours away from everywhere that counts. */
export const pastHour = (at: Date): number =>
  at.getUTCMinutes() * 60 + at.getUTCSeconds() + at.getUTCMilliseconds() / 1000;
