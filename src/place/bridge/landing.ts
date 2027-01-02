export type Solid = (x: number, y: number) => unknown;
const around = (r: number, n: number) =>
  Array.from({ length: n }, (_, k): [number, number] => [
    Math.cos((k * 2 * Math.PI) / n) * r,
    Math.sin((k * 2 * Math.PI) / n) * r,
  ]);
const tight = around(1, 4),
  cells = [-4, -3, -2, -1, 0, 1, 2, 3, 4],
  wide = cells.flatMap((i) => cells.map((j): [number, number] => [i, j])).filter(([i, j]) => Math.hypot(i, j) <= 4.5);
export const roomy = (solid: Solid, x: number, y: number) => !wide.some(([i, j]) => solid(x + i, y + j));
const OUT = 60,
  NEAR = 40,
  FAR = 160,
  SIDES = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
const walled = (solid: Solid, x: number, y: number): Set<string> | null => {
  const seen = new Set([`${Math.round(x)},${Math.round(y)}`]),
    next: [x: number, y: number][] = [[x, y]];
  for (let at = next.pop(); at; at = next.pop()) {
    const [a, b] = at,
      ways = SIDES.map(([i, j]): [number, number] => [a + i, b + j]).sort(
        ([p, q], [u, v]) => Math.hypot(p - x, q - y) - Math.hypot(u - x, v - y),
      );
    for (const [p, q] of ways) {
      const key = `${Math.round(p)},${Math.round(q)}`;
      if (seen.has(key) || solid(p, q)) continue;
      if (Math.hypot(p - x, q - y) >= OUT) return null;
      seen.add(key);
      next.push([p, q]);
    }
  }
  return seen;
};
export const shut = (solid: Solid, x: number, y: number): boolean => !!solid(x, y) || walled(solid, x, y) !== null;
const openly = (solid: Solid) => {
  const closed = new Set<string>();
  return (x: number, y: number): boolean => {
    if (closed.has(`${Math.round(x)},${Math.round(y)}`)) return false;
    const pit = walled(solid, x, y);
    pit?.forEach((key) => closed.add(key));
    return !pit;
  };
};
const nearest = (
  solid: Solid,
  x: number,
  y: number,
  probes: [number, number][],
  reach: number,
  fits: (x: number, y: number) => boolean = () => true,
): [number, number] | null => {
  for (let r = 0; r < reach; r += 1)
    for (const [i, j] of r ? around(r, Math.ceil(r * 5.2)) : [[0, 0]])
      if (!probes.some(([a, b]) => solid(x + i + a, y + j + b)) && fits(x + i, y + j)) return [x + i, y + j];
  return null;
};
export const landing = (solid: Solid, x: number, y: number): [number, number] => {
  const open = openly(solid);
  for (const reach of [NEAR, FAR])
    for (const probes of [wide, tight]) {
      const spot = nearest(solid, x, y, probes, reach, open);
      if (spot) return spot;
    }
  return [x, y];
};
interface Point {
  x: number;
  y: number;
}
const REACH = 250,
  EVERY = 12,
  BACK = 12,
  ASIDE = 8,
  BESIDE = 15;
const sight = (solid: Solid, from: Point, to: Point) => {
  const long = Math.hypot(to.x - from.x, to.y - from.y),
    dx = (to.x - from.x) / (long || 1),
    dy = (to.y - from.y) / (long || 1);
  let hit = long,
    open = 0;
  for (let d = 0; d < long; d += 1) {
    const wall = solid(from.x + dx * d, from.y + dy * d);
    if (wall) hit = Math.min(hit, d);
    else if (d > hit) open += 1;
  }
  return { hit, open, dx, dy };
};
export const front = (solid: Solid, lines: number[][], p: Point): Point | null => {
  const spots: (Point & { far: number })[] = [],
    add = (x: number, y: number) => {
      const far = Math.hypot(x - p.x, y - p.y);
      if (far < REACH) spots.push({ x, y, far });
    };
  for (const c of lines)
    for (let k = 2; k < c.length; k += 2) {
      const ax = c[k - 2],
        ay = c[k - 1],
        dx = c[k] - ax,
        dy = c[k + 1] - ay,
        long = Math.hypot(dx, dy) || 1,
        near = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / long ** 2));
      if (Math.hypot(ax + dx * near - p.x, ay + dy * near - p.y) >= REACH) continue;
      add(ax + dx * near, ay + dy * near);
      for (let d = 0; d <= long; d += EVERY) add(ax + (dx * d) / long, ay + (dy * d) / long);
    }
  let best: Point | null = null,
    least = Infinity;
  for (const s of spots.sort((a, b) => a.far - b.far)) {
    if (s.far >= least) break;
    const { hit, open, dx, dy } = sight(solid, s, p),
      cost = s.far + open * 2,
      step = Math.max(0, Math.min(ASIDE, hit - BACK));
    if (cost < least) [best, least] = [{ x: s.x + dx * step, y: s.y + dy * step }, cost];
  }
  if (!best || shut(solid, p.x, p.y)) return best;
  const far = Math.hypot(best.x - p.x, best.y - p.y),
    part = Math.min(1, BESIDE / (far || 1)),
    by = { x: p.x + (best.x - p.x) * part, y: p.y + (best.y - p.y) * part };
  return solid(by.x, by.y) ? best : by;
};
export const beside = (solid: Solid, x: number, y: number): [number, number] =>
  nearest(solid, x, y, wide, 6) ?? nearest(solid, x, y, tight, 40) ?? [x, y];
