/** One of these by its weight, for a toss between 0 and 1. */
export const chosen = (of: Record<string, number>, toss: number): string => {
  const all = Object.entries(of);
  let left = toss * all.reduce((a, [, n]) => a + n, 0);
  for (const [k, n] of all) {
    left -= n;
    if (left <= 0) return k;
  }
  return all[0][0];
};
