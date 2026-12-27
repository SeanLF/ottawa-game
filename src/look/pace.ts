export const ROWS = { calm: 10, slow: 4 };
const TURNS = 0.6,
  RUNS = 4,
  LATE = 19,
  CLOSE = 260;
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
export const shareOf = (k: number, n: number): number => 1 / (n - k);
