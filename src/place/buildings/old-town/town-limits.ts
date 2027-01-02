import limits from "./town-limits.json" with { type: "json" };

type Line = readonly (readonly number[])[];
const boxed = (lines: Record<string, Line>) =>
  Object.values(lines).map((line) => {
    const xs = line.map((p) => p[0]),
      ys = line.map((p) => p[1]);
    return { line, low: [Math.min(...xs), Math.min(...ys)], high: [Math.max(...xs), Math.max(...ys)] };
  });
const holds = (line: Line, x: number, y: number): boolean => {
  let inside = false;
  for (let k = 0, m = line.length - 1; k < line.length; m = k, k += 1) {
    const [ax, ay] = line[m],
      [bx, by] = line[k];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  }
  return inside;
};
const among =
  (rings: ReturnType<typeof boxed>) =>
  (x: number, y: number): boolean =>
    rings.some(({ line, low, high }) => x > low[0] && x < high[0] && y > low[1] && y < high[1] && holds(line, x, y));
const { shops, built } = limits,
  rings = boxed(limits.rings as Record<string, Line>),
  streets = new Set(shops.streets),
  off = (x: number, y: number): number => Math.hypot(x - shops.at[0], y - shops.at[1]);
export const inTown = among(rings);
export const isOpen = among(
  boxed({ ...limits.open, bare: limits.bare["Post Office and the bridges"] } as Record<string, Line>),
);
export const isBare = among(boxed({ bare: limits.bare["Post Office and the bridges"] } as Record<string, Line>));
export const trades = (street: string, x: number, y: number): boolean => streets.has(street) && off(x, y) < shops.reach;
export const builtAt = (x: number, y: number): number =>
  built.near + (built.edge - built.near) * Math.max(0, Math.min(1, (off(x, y) - built.from) / (built.to - built.from)));
const CELL = 128,
  WANDERS = 20,
  SEEN = 13;
export const townly = (i: number, j: number): number => {
  let n = 0;
  for (let v = 0; v < SEEN; v += 1)
    for (let u = 0; u < SEEN; u += 1)
      if (
        inTown(
          i * CELL - WANDERS + (u * (CELL + 2 * WANDERS)) / (SEEN - 1),
          j * CELL - WANDERS + (v * (CELL + 2 * WANDERS)) / (SEEN - 1),
        )
      )
        n += 1;
  return n === SEEN * SEEN ? 1 : n ? 0.5 : 0;
};
