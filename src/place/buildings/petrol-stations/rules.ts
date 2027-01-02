import { boxed, gap, type Point, type Rings, within } from "../../../base/design/polygon-math.ts";

export type { Point, Rings };
export interface Ground {
  buildings: Point[][];
  paved: Rings[];
}
export interface Rect {
  at: Point;
  face: number;
  wide: number;
  deep: number;
}
const MARGIN = 0.5,
  SAMPLE = 1,
  GRID = 1.5;
export const placed = ({ at: [x, y], face }: Pick<Rect, "at" | "face">, out: number, side: number): Point => [
  x + Math.cos(face) * out - Math.sin(face) * side,
  y + Math.sin(face) * out + Math.cos(face) * side,
];
export const taken = ({ buildings, paved }: Ground, x: number, y: number): boolean =>
  buildings.some((b) => within([b], x, y)) || paved.some((p) => within(p, x, y));
const inRect = ({ at: [cx, cy], face, wide, deep }: Rect, [x, y]: Point): boolean => {
  const out = (x - cx) * Math.cos(face) + (y - cy) * Math.sin(face),
    side = (y - cy) * Math.cos(face) - (x - cx) * Math.sin(face);
  return Math.abs(out) < deep / 2 && Math.abs(side) < wide / 2;
};
const steps = (long: number): number[] => {
  const n = Math.max(1, Math.ceil(long / SAMPLE));
  return Array.from({ length: n + 1 }, (_, k) => (k / n - 0.5) * long);
};
export const clear = (ground: Ground, rect: Rect, margin = MARGIN): boolean => {
  const grown = { ...rect, wide: rect.wide + margin * 2, deep: rect.deep + margin * 2 },
    rings = [...ground.buildings, ...ground.paved.flat()];
  return (
    steps(grown.deep).every((out) => steps(grown.wide).every((side) => !taken(ground, ...placed(grown, out, side)))) &&
    !rings.some((r) => r.some((p) => inRect(grown, p)))
  );
};
const onto = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): Point => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + dx * u, ay + dy * u];
};
export const edges = (ring: Point[]): [Point, Point][] => ring.map((p, k) => [p, ring[(k + 1) % ring.length]]);
export const kerbside = ({ paved }: Ground, from: Point): Point | null => {
  let best: Point | null = null,
    least = Infinity;
  for (const [a, b] of paved.flat().flatMap(edges)) {
    const q = onto(from, a, b),
      far = Math.hypot(q[0] - from[0], q[1] - from[1]);
    if (far < least) {
      least = far;
      best = q;
    }
  }
  return best;
};
export const toward = ([x, y]: Point, [u, v]: Point): number => Math.atan2(v - y, u - x);
export const canopyOf = (ground: Ground, ring: Point[]): Rect | null => {
  const box = boxed(ring, () => true);
  if (!box) return null;
  const at: Point = [box.reduce((s, p) => s + p[0] / 4, 0), box.reduce((s, p) => s + p[1] / 4, 0)],
    road = kerbside(ground, at),
    along = toward(box[0], box[1]),
    a = Math.hypot(box[1][0] - box[0][0], box[1][1] - box[0][1]),
    b = Math.hypot(box[2][0] - box[1][0], box[2][1] - box[1][1]),
    wanted = road ? toward(at, road) : along,
    turns = [0, 1, 2, 3].map((k) => along + (k * Math.PI) / 2),
    face = turns.reduce((best, t) => (Math.cos(t - wanted) > Math.cos(best - wanted) ? t : best)),
    sideways = Math.abs(Math.cos(face - along)) > 0.5;
  return { at, face, wide: sideways ? b : a, deep: sideways ? a : b };
};
export const fitted = (
  ground: Ground,
  from: Point,
  sizes: readonly (readonly [wide: number, deep: number])[],
  reach: number,
): Rect | null => {
  const road = kerbside(ground, from);
  if (!road) return null;
  const n = Math.floor(reach / GRID),
    spots = Array.from(
      { length: (n * 2 + 1) ** 2 },
      (_, k): Point => [from[0] + ((k % (n * 2 + 1)) - n) * GRID, from[1] + (Math.floor(k / (n * 2 + 1)) - n) * GRID],
    )
      .filter((p) => !taken(ground, ...p))
      .map((at) => ({ at, far: Math.hypot(at[0] - from[0], at[1] - from[1]) }))
      .filter(({ far }) => far <= reach)
      .sort((a, b) => a.far - b.far);
  for (const [wide, deep] of sizes)
    for (const { at } of spots) {
      const near = kerbside(ground, at) ?? road,
        rect = { at, face: toward(at, near), wide, deep };
      if (clear(ground, rect)) return rect;
    }
  return null;
};
export const free = (ground: Ground, at: Point, room: number): boolean =>
  !taken(ground, ...at) && ![...ground.buildings, ...ground.paved.flat()].some((r) => gap([r], ...at) < room);
