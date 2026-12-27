type Spot = [x: number, y: number];
/** The block a piece lies over, seen from its owner: itself, east, north, west, south, or none of these. */
export const SIDES = [
    [0, 0],
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const,
  BEYOND = SIDES.length;

/** What of a ring lies on one side of a line. A ring that is cut in two keeps edges along the line that run forth and back. */
export const keep = (ring: Spot[], axis: 0 | 1, line: number, sign: 1 | -1): Spot[] =>
  ring.flatMap((a, k) => {
    const b = ring[(k + 1) % ring.length],
      da = (a[axis] - line) * sign,
      db = (b[axis] - line) * sign,
      out: Spot[] = da >= 0 ? [a] : [];
    if (da * db < 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  });
/** Cuts a triangle at the block lines, so that every piece lies under the air photo of one block. */
export const pieces = (tri: Spot[], i: number, j: number, size: number): { side: number; tris: Spot[][] }[] => {
  const span = (axis: 0 | 1) => {
    const all = tri.map((p) => p[axis] / size);
    return [Math.floor(Math.min(...all) + 1e-6), Math.ceil(Math.max(...all) - 1e-6)];
  };
  const [i0, i1] = span(0),
    [j0, j1] = span(1),
    out: { side: number; tris: Spot[][] }[] = [];
  for (let a = i0; a < i1; a += 1)
    for (let b = j0; b < j1; b += 1) {
      const whole = i1 - i0 === 1 && j1 - j0 === 1,
        ring = whole
          ? tri
          : keep(keep(keep(keep(tri, 0, a * size, 1), 0, (a + 1) * size, -1), 1, b * size, 1), 1, (b + 1) * size, -1);
      const side = SIDES.findIndex(([x, y]) => x === a - i && y === b - j);
      if (ring.length > 2)
        out.push({ side: side < 0 ? BEYOND : side, tris: ring.slice(2).map((p, k) => [ring[0], ring[k + 1], p]) });
    }
  return out;
};
