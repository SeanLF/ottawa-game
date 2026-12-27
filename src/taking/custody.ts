/** The police keep his guns for a while after an arrest. `until` is in seconds of the page's clock. */
export const custody = { until: -1 };
const EACH = 30;
export const keeps = (leaves: number, t: number): void => {
  custody.until = t + EACH * Math.max(1, leaves);
};
/** The time until then as "1:20", or null when it is over. */
export const until = (then: number, t: number): string | null => {
  const left = Math.ceil(then - t);
  return left <= 0 ? null : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
};
/** How long he has to wait for them, or null when he has them. */
export const waits = (t: number): string | null => until(custody.until, t);
