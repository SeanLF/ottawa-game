export interface Beat {
  period: number;
  cost: number;
}
export const rateOf = (gaps: readonly number[]): number => {
  const real = gaps.filter((g) => g > 2).sort((a, b) => a - b),
    gap = real[Math.floor(real.length * 0.3)] ?? 1000 / 60;
  return gap < 10.5 ? 120 : gap < 25 ? 60 : 30;
};
export const extra = (at: number, now: number, { period, cost }: Beat, waiting: number): number | null => {
  const due = at + period / 2;
  return period < 12 ||
    period > 25 ||
    waiting > 1 ||
    now > due + period / 8 ||
    Math.max(now, due) + cost > at + period - 0.5
    ? null
    : due;
};
/** Whether this turn of the screen gets a picture of its own, when only so many a second may come. */
export const turns = (now: number, drawn: number, most: number): boolean => drawn < 0 || now - drawn > 1000 / most - 4;
/** `held`: we keep it at `rate` ourselves. Then a full rate is neither slow nor a reason to ask more of the chip. */
export const fair = (fps: number, rate: number, held = false): number =>
  held ? (fps > rate * 0.93 ? 55 : (fps * 55) / rate) : rate < 100 ? fps : fps > rate * 0.95 ? 60 : fps > 50 ? 55 : fps;
