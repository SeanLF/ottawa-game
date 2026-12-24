const GAP = 0.28;
export const reach = (hx: number, hy: number, hz: number, ox: number, oy: number, oz: number, walls: readonly number[], ground: (x: number, y: number) => number): number => {
  const long = Math.hypot(ox, oy, oz);
  if (long < 1e-3) return 1;
  let best = 1;
  for (let k = 0; k + 3 < walls.length; k += 4) {
    const ax = walls[k], ay = walls[k + 1], ex = walls[k + 2] - ax, ey = walls[k + 3] - ay, across = ox * ey - oy * ex, wide = Math.hypot(ex, ey) || 1;
    if (Math.abs(across) < 1e-9) continue;
    const t = ((ax - hx) * ey - (ay - hy) * ex) / across, u = ((ax - hx) * oy - (ay - hy) * ox) / across, slack = GAP / wide, gap = GAP * wide / Math.abs(across);
    if (t >= 0 && t - gap < best && u >= -slack && u <= 1 + slack) best = Math.max(0, t - gap);
  }
  for (let k = 1; k <= 8; k += 1) {
    const t = k / 8;
    if (t > best) break;
    if (hz + oz * t < ground(hx + ox * t, hy + oy * t) + GAP) { best = Math.max(0, t - 1 / 8); break; }
  }
  return best;
};
