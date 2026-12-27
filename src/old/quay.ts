import table from "./bridges.json" with { type: "json" };

const {
    stood: { half, road, lines },
    quay,
  } = table,
  SOFT = 1,
  END = 4;
/** Metres along a line and to the left of it, and back to the map. */
export const frameOn = ([ax, ay, bx, by]: readonly number[]) => {
  const long = Math.hypot(bx - ax, by - ay),
    ux = (bx - ax) / long,
    uy = (by - ay) / long;
  return {
    long,
    way: [ux, uy] as const,
    at: (s: number, left: number): [x: number, y: number] => [ax + ux * s - uy * left, ay + uy * s + ux * left],
    of: (x: number, y: number): [s: number, left: number] => [
      (x - ax) * ux + (y - ay) * uy,
      (y - ay) * ux - (x - ax) * uy,
    ],
  };
};
/** The two bridges from west to east, and the wall between their west ends, seen from the north. */
export const DUFFERIN = frameOn(lines["Dufferin Bridge"]),
  SAPPERS = frameOn(lines["Sappers' Bridge"]),
  HALF = half;
export const WALL = frameOn([...DUFFERIN.at(quay.from[0], -half), ...SAPPERS.at(quay.from[1], half)]);
/** Is this on the road of a bridge that stood in 1893? */
export const onBridge = (x: number, y: number): boolean =>
  [DUFFERIN, SAPPERS].some((b) => {
    const [s, left] = b.of(x, y);
    return s >= 0 && s <= b.long && Math.abs(left) <= road;
  });
export const bridges = Object.entries(lines).map(([name, line]) => ({ name, half: road, line }));
/** Is the ground of this block another one than today's here? */
export const quayed = (i: number, j: number): boolean => quay.blocks.includes(`${i},${j}`);
/** The ground of today with the quay dug into it. */
export const dug = (x: number, y: number, z: number): number => {
  const [, out] = WALL.of(x, y);
  if (out < -quay.behind || out > quay.reach) return z;
  const [s, left] = SAPPERS.of(x, y),
    under =
      Math.max(0, DUFFERIN.of(x, y)[1] + half - SOFT) + Math.max(0, half - left - SOFT) + Math.max(0, END - s) * 3;
  return Math.min(z, quay.z - quay.fall * Math.max(0, out) + quay.bank * under);
};
