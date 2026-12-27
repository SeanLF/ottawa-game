export const rateOf = (gaps: readonly number[]): number => {
  const real = gaps.filter((g) => g > 2).sort((a, b) => a - b),
    gap = real[Math.floor(real.length * 0.3)] ?? 1000 / 60;
  return gap < 10.5 ? 120 : gap < 25 ? 60 : 30;
};
export const turns = (now: number, drawn: number, most: number): boolean => drawn < 0 || now - drawn > 1000 / most - 4;
export const fair = (fps: number, rate: number, held = false): number =>
  held ? (fps > rate * 0.93 ? 55 : (fps * 55) / rate) : rate < 100 ? fps : fps > rate * 0.95 ? 60 : fps > 50 ? 55 : fps;
