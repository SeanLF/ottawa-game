type Spot = [x: number, y: number];
export interface Lip {
  a: Spot;
  b: Spot /** Height of the ground along the edge, and of what lies lower behind it. */;
  top: [number, number];
  foot: [number, number];
}
const GRID = 2,
  OFF = 1e-3,
  PAST = 0.06,
  LEAST = 0.01;
const whole = (v: number) => Math.abs(v / GRID - Math.round(v / GRID)) * GRID < OFF;
/** Whether an edge lies on the lines between the triangles of the ground, where the next triangle goes on. */
const onLines = ([ax, ay]: Spot, [bx, by]: Spot) =>
  (whole(ax) && Math.abs(ax - bx) < OFF) ||
  (whole(ay) && Math.abs(ay - by) < OFF) ||
  (whole(ax + ay) && Math.abs(ax + ay - bx - by) < OFF);
/** The rim of an opening in the ground of a block: the edges of the cut triangles that no other triangle shares, each with the hole to its right. */
export const rim = (left: readonly number[]): [Spot, Spot][] => {
  const edges = new Map<string, [Spot, Spot]>(),
    name = ([x, y]: Spot) => `${Math.round(x * 500)},${Math.round(y * 500)}`;
  for (let k = 0; k < left.length; k += 6) {
    const tri = [0, 2, 4].map((c): Spot => [left[k + c], left[k + c + 1]]),
      turned =
        (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]) < 0,
      ring = turned ? tri.reverse() : tri;
    ring.forEach((a, c) => {
      const b = ring[(c + 1) % 3];
      if (!edges.delete(`${name(b)}>${name(a)}`)) edges.set(`${name(a)}>${name(b)}`, [a, b]);
    });
  }
  return [...edges.values()].filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > OFF && !onLines(a, b));
};
/** Where the ground at the rim stands higher than the step or ramp that starts there, you would look under the ground: those places get a side. The front edge over the mouth of a tunnel gets none, or it would wall the tunnel up. */
export const lips = (
  left: readonly number[],
  x0: number,
  y0: number,
  ground: (x: number, y: number) => number,
  floor: (x: number, y: number) => number | null,
  tunnel: (x: number, y: number) => number | null = () => null,
): Lip[] =>
  rim(left).flatMap(([p, q]) => {
    const a: Spot = [p[0] + x0, p[1] + y0],
      b: Spot = [q[0] + x0, q[1] + y0],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      nx = ((b[1] - a[1]) / l) * PAST,
      ny = (-(b[0] - a[0]) / l) * PAST,
      at = (t: number) => floor(a[0] + (b[0] - a[0]) * t + nx, a[1] + (b[1] - a[1]) * t + ny),
      mid = at(0.5);
    if (mid === null || tunnel((a[0] + b[0]) / 2 - nx, (a[1] + b[1]) / 2 - ny) !== null) return [];
    const top: [number, number] = [ground(...a), ground(...b)],
      foot: [number, number] = [at(0.02) ?? mid, at(0.98) ?? mid];
    return Math.max(top[0] - foot[0], top[1] - foot[1]) > LEAST
      ? [{ a, b, top, foot: [Math.min(top[0], foot[0]), Math.min(top[1], foot[1])] }]
      : [];
  });
