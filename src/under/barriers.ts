/** The same runs in the form the player's collisions use. */
export const barriers = (runs: number[][]): number[] =>
  runs.flatMap((n) =>
    Array.from({ length: n.length / 6 - 1 }, (_, k) => k * 6).flatMap((k) => {
      const low = Math.min(n[k + 4], n[k + 10]);
      return [n[k], n[k + 1], n[k + 6], n[k + 7], 0.01, Math.max(n[k + 5], n[k + 11]) - low, low, -1];
    }),
  );
