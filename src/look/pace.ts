export const ROWS = { calm: 10, slow: 4 };
const TURNS = 0.6,
  RUNS = 4,
  LATE = 19,
  CLOSE = 260;
/** How many of the 32 rows of a layer are traced in this frame. On an M4 Pro 12 rows took 2.6 ms at Slater in the evening, the dearest place so far. */
export const rowsFor = ({
  dt,
  turn,
  speed,
  bare,
  far,
}: {
  dt: number;
  turn: number;
  speed: number;
  bare: boolean;
  far: number;
}): number => {
  if (turn > TURNS) return 0;
  if (speed > RUNS) return bare && far < CLOSE ? ROWS.slow : 0;
  return dt > LATE ? ROWS.slow : ROWS.calm;
};
/** The share of the new value in pass k of n, so that n passes over the same place blend evenly from old to new. */
export const shareOf = (k: number, n: number): number => 1 / (n - k);
