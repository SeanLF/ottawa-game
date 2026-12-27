/** Half a metre of room on each side. A step may not come closer to a wall, but whoever already stands too close may always step along it or away. */
const ROOM = 0.5,
  SIDES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
export const passes = (
  wall: (x: number, y: number) => boolean,
  x: number,
  y: number,
  a: number,
  b: number,
): boolean => {
  if (wall(x, y)) return true;
  if (wall(a, b)) return false;
  for (const [i, j] of SIDES)
    if (wall(a + i * ROOM, b + j * ROOM) && ((a - x) * i + (b - y) * j > 0 || !wall(x + i * ROOM, y + j * ROOM)))
      return false;
  return true;
};
