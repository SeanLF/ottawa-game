export interface At {
  x: number;
  y: number;
  level: number;
}
export interface Rise {
  levels: readonly [number, number];
  low: readonly [number, number];
  high: readonly [number, number];
}
export interface Leg {
  x: number;
  y: number /** Whether the escalator there goes up or down, null for the place itself. */;
  up: boolean | null;
}
/** Where he goes next to get there: the place itself on the same floor, otherwise the foot or the head of the escalator on the shortest way. */
export const leads = (from: At, to: At, rises: readonly Rise[]): Leg => {
  const way = (at: At, left: readonly Rise[]): Leg & { far: number } => {
    if (at.level === to.level) return { far: Math.hypot(to.x - at.x, to.y - at.y), x: to.x, y: to.y, up: null };
    let best: Leg & { far: number } = { far: Infinity, x: to.x, y: to.y, up: null };
    for (const r of left) {
      const up = r.levels[0] === at.level;
      if (!up && r.levels[1] !== at.level) continue;
      const [[x, y], [u, v]] = up ? [r.low, r.high] : [r.high, r.low],
        far =
          Math.hypot(x - at.x, y - at.y) +
          Math.hypot(u - x, v - y) +
          way(
            { x: u, y: v, level: r.levels[up ? 1 : 0] },
            left.filter((q) => q !== r),
          ).far;
      if (far < best.far) best = { far, x, y, up };
    }
    return best;
  };
  const { x, y, up } = way(from, rises);
  return { x, y, up };
};
