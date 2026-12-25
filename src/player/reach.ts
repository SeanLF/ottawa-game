const GAP = 0.28;
export const reach = (hx: number, hy: number, hz: number, ox: number, oy: number, oz: number, walls: readonly number[], ground: (x: number, y: number) => number, posts: Iterable<{ x: number; y: number; r: number }> = [], lid: (x: number, y: number) => number | null = () => null): number => {
  const long = Math.hypot(ox, oy, oz);
  if (long < 1e-3) return 1;
  let best = 1;
  for (let k = 0; k + 3 < walls.length; k += 4) {
    const ax = walls[k], ay = walls[k + 1], ex = walls[k + 2] - ax, ey = walls[k + 3] - ay, across = ox * ey - oy * ex, wide = Math.hypot(ex, ey) || 1;
    if (Math.abs(across) < 1e-9) continue;
    const t = ((ax - hx) * ey - (ay - hy) * ex) / across, u = ((ax - hx) * oy - (ay - hy) * ox) / across, slack = GAP / wide, gap = GAP * wide / Math.abs(across);
    if (t >= 0 && t - gap < best && u >= -slack && u <= 1 + slack) best = Math.max(0, t - gap);
  }
  const flat = ox * ox + oy * oy;
  for (const p of posts) {
    const px = p.x - hx, py = p.y - hy, room = p.r + GAP, near = px * px + py * py, along = (px * ox + py * oy) / (flat || 1), off = near - along * along * flat;
    if (near < room * room || along <= 0 || off >= room * room || flat < 1e-6) continue;
    best = Math.min(best, Math.max(0, along - Math.sqrt((room * room - off) / flat)));
  }
  for (let k = 1; k <= 8; k += 1) {
    const t = k / 8;
    if (t > best) break;
    const top = lid(hx + ox * t, hy + oy * t);
    if (hz + oz * t < ground(hx + ox * t, hy + oy * t) + GAP || (top !== null && hz + oz * t > top - GAP)) { best = Math.max(0, t - 1 / 8); break; }
  }
  return best;
};
