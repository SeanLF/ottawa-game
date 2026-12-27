import limits from "./limits.json" with { type: "json" };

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
/** Is a place inside the town of about 1893? */
export const inTown = among(rings);
/** Ground inside the town on which no house stood. */
export const isOpen = among(
  boxed({ ...limits.open, bare: limits.bare["Post Office and the bridges"] } as Record<string, Line>),
);
/** Ground inside the town that was paved or built over: no tree of today stood there. */
export const isBare = among(boxed({ bare: limits.bare["Post Office and the bridges"] } as Record<string, Line>));
/** Do shops stand wall to wall on this street here? */
export const trades = (street: string, x: number, y: number): boolean => streets.has(street) && off(x, y) < shops.reach;
/** The share of the lots with a house on them. */
export const builtAt = (x: number, y: number): number =>
  built.near + (built.edge - built.near) * Math.max(0, Math.min(1, (off(x, y) - built.from) / (built.to - built.from)));
const CELL = 128,
  WANDERS = 20,
  SEEN = 13;
/** Whether a block lies in the town: 1 wholly, 0 not at all, and between them where the edge runs through it. */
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
const metres = (v: number): string => v.toFixed(1),
  sides = rings.flatMap(({ line }) =>
    line.map((b, k) => {
      const a = line[(k + line.length - 1) % line.length];
      return `vec4(${[...a, ...b].map(metres).join()})`;
    }),
  );
const box = rings.reduce(
  (b, { low, high }) => [
    Math.min(b[0], low[0]),
    Math.min(b[1], low[1]),
    Math.max(b[2], high[0]),
    Math.max(b[3], high[1]),
  ],
  [Infinity, Infinity, -Infinity, -Infinity],
);
/** The same for a shader: 1 in the town, 0 in the fields. The edge wanders a little, as gardens end. */
export const TOWN = `
const vec4 sidesO[${sides.length}] = vec4[${sides.length}](${sides.join()});
float townO(vec2 p) {
  p += (vec2(noise2(p * 0.031), noise2(p * 0.031 + 17.0)) - 0.5) * 34.0; if (p.x < ${metres(box[0])} || p.y < ${metres(box[1])} || p.x > ${metres(box[2])} || p.y > ${metres(box[3])}) return 0.0;
  bool inside = false; for (int k = 0; k < ${sides.length}; k++) { vec4 s = sidesO[k]; if ((s.y > p.y) != (s.w > p.y) && p.x < s.x + (p.y - s.y) / (s.w - s.y) * (s.z - s.x)) inside = !inside; }
  return inside ? 1.0 : 0.0;
}`;
