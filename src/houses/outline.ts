export type Spot = readonly [x: number, y: number];
/** One side of a house: from a to b with the outside on the right, and the height of the ground at its foot over the base. */
export interface Side {
  a: Spot;
  b: Spot;
  foot: number;
}
export interface Ring {
  sides: Side[];
  base: number /** Where its walls start, over the base: 0 for a house, more for the upper part of a tower. */;
  from: number;
  top: number;
}
const near = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
/** The sides of a house from the wall pieces of its block, eight numbers a piece: a, b, from, to, base, house. Pieces in one line become one side. */
export const outlines = (walls: Float32Array, feet: Float32Array | null, house: number): Ring[] => {
  const rings: Ring[] = [];
  let open: Side[] = [];
  const close = (base: number, from: number, top: number) => {
    const sides: Side[] = [];
    for (const s of open) {
      const last = sides.at(-1),
        ux = s.b[0] - s.a[0],
        uy = s.b[1] - s.a[1],
        l = Math.hypot(ux, uy);
      if (last) {
        const vx = last.b[0] - last.a[0],
          vy = last.b[1] - last.a[1],
          m = Math.hypot(vx, vy);
        if (Math.abs(ux * vy - uy * vx) / (l * m || 1) < 0.045 && ux * vx + uy * vy > 0) {
          sides[sides.length - 1] = { a: last.a, b: s.b, foot: Math.min(last.foot, s.foot) };
          continue;
        }
      }
      sides.push(s);
    }
    if (sides.length > 2) rings.push({ sides, base, from, top });
    open = [];
  };
  for (let k = 0; k < walls.length; k += 8) {
    if (walls[k + 7] !== house) continue;
    const a: Spot = [walls[k], walls[k + 1]],
      b: Spot = [walls[k + 2], walls[k + 3]],
      foot = feet ? feet[k / 4] : 0;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02) open.push({ a, b, foot });
    if (open.length && near(b, open[0].a)) close(walls[k + 6], walls[k + 4], walls[k + 5]);
  }
  return rings;
};
/** The outline moved inwards, each side by its own distance. */
export const inset = (sides: readonly Side[], by: readonly number[]): Spot[] =>
  sides.map((s, k) => {
    const p = sides[(k + sides.length - 1) % sides.length],
      q = by[(k + sides.length - 1) % sides.length],
      line = ({ a, b }: Side, d: number) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          ux = (b[0] - a[0]) / l,
          uy = (b[1] - a[1]) / l;
        return { x: a[0] - uy * d, y: a[1] + ux * d, ux, uy };
      };
    const m = line(p, q),
      n = line(s, by[k]),
      turn = m.ux * n.uy - m.uy * n.ux;
    if (Math.abs(turn) < 0.05) return [n.x, n.y];
    const t = ((n.x - m.x) * n.uy - (n.y - m.y) * n.ux) / turn;
    return [m.x + m.ux * t, m.y + m.uy * t];
  });
/** How much of the box around it, laid along one of its sides, a house covers: 1 is a plain rectangle. */
export const filled = (sides: readonly Side[], { a, b }: Side): number => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / l,
    uy = (b[1] - a[1]) / l,
    us = sides.map((s) => s.a[0] * ux + s.a[1] * uy),
    vs = sides.map((s) => s.a[0] * uy - s.a[1] * ux),
    area = Math.abs(sides.reduce((n, s) => n + s.a[0] * s.b[1] - s.b[0] * s.a[1], 0) / 2);
  return area / ((Math.max(...us) - Math.min(...us)) * (Math.max(...vs) - Math.min(...vs)) || 1);
};
/** The side a photographed line lies on, or -1. */
export const sideOf = (sides: readonly Side[], [ax, ay, bx, by]: readonly [number, number, number, number]): number => {
  let best = -1,
    most = 0.5;
  sides.forEach(({ a, b }, k) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / l,
      uy = (b[1] - a[1]) / l,
      along = (x: number, y: number) => (x - a[0]) * ux + (y - a[1]) * uy,
      off = (x: number, y: number) => Math.abs((x - a[0]) * uy - (y - a[1]) * ux),
      long = Math.hypot(bx - ax, by - ay);
    if (off(ax, ay) > 2 || off(bx, by) > 2 || (bx - ax) * ux + (by - ay) * uy < 0) return;
    const share =
      (Math.min(l, Math.max(along(ax, ay), along(bx, by))) - Math.max(0, Math.min(along(ax, ay), along(bx, by)))) /
      Math.min(l, long);
    if (share > most) {
      most = share;
      best = k;
    }
  });
  return best;
};
/** West, south, east and north end of some outlines. */
export type Box = readonly [west: number, south: number, east: number, north: number];
export const covered = (rings: readonly Ring[]): Box =>
  rings
    .flatMap((r) => r.sides)
    .reduce<Box>(
      ([w, s, e, n], { a: [x, y] }) => [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)],
      [Infinity, Infinity, -Infinity, -Infinity],
    );
/** Metres from a place to the nearest point of a box, 0 inside it. */
export const away = ([w, s, e, n]: Box, x: number, y: number): number =>
  Math.hypot(Math.max(w - x, 0, x - e), Math.max(s - y, 0, y - n));
