const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3],
  STICKS = 0.35;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const headingTo = (
  x: number,
  y: number,
  want: number,
  had: number,
  free: (x: number, y: number) => boolean,
  reach = 1.5,
): number | null => {
  const tried = TURNS.map((by) => ({
    a: want + by,
    worth: Math.abs(by) + STICKS * Math.abs(wrap(want + by - had)),
  })).sort((a, b) => a.worth - b.worth);
  return (
    tried.find(({ a }) =>
      [0.1, 0.35, 0.7, 1].every((part) => free(x + Math.cos(a) * reach * part, y + Math.sin(a) * reach * part)),
    )?.a ?? null
  );
};
