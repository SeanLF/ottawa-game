export type Front = readonly [ax: number, ay: number, bx: number, by: number, ...rest: unknown[]];
export interface Door { x: number; y: number; into: [number, number]; far: number }
const EDGE = 0.2;
export const doorNear = (x: number, y: number, fronts: Iterable<Front>, reach: number, from?: { x: number; y: number } | null): Door | null => {
  let best: Door | null = null;
  for (const [ax, ay, bx, by] of fronts) {
    const dx = bx - ax, dy = by - ay, long = Math.hypot(dx, dy);
    if (long < 1) continue;
    const share = Math.max(EDGE, Math.min(1 - EDGE, ((x - ax) * dx + (y - ay) * dy) / (long * long))), px = ax + dx * share, py = ay + dy * share, far = Math.hypot(px - x, py - y);
    if (far > (best?.far ?? reach)) continue;
    if (from && Math.hypot(from.x - px, from.y - py) < far + 1) continue;
    const side = (x - ax) * dy - (y - ay) * dx > 0 ? -1 : 1;
    best = { x: px, y: py, into: [(dy / long) * side, (-dx / long) * side], far };
  }
  return best;
};
