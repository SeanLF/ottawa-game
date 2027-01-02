export const custody = { until: -1 };
const EACH = 30;
export const keeps = (leaves: number, t: number): void => {
  custody.until = t + EACH * Math.max(1, leaves);
};
export const until = (then: number, t: number): string | null => {
  const left = Math.ceil(then - t);
  return left <= 0 ? null : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
};
export const waits = (t: number): string | null => until(custody.until, t);
