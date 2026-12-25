const GAP = 0.28;
export const reach = (hx: number, hy: number, hz: number, ox: number, oy: number, oz: number, walls: readonly number[], ground: (x: number, y: number) => number, posts: Iterable<{ x: number; y: number; r: number; low?: boolean }> = [], lid: (x: number, y: number) => number | null = () => null): number => {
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
    if (p.low) continue;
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

const TIGHT = 1.2, LOOSE = 1.6, ROOMY = 2.2, FINE = 0.05, /** So far from the wall, as an angle, that it does not fill half of the picture. */ BESIDE = 0.3, wrapped = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * How far round him the camera goes when something stands right behind his seat. `free` gives the metres that it has in a direction of the look.
 * It stays behind him while there is room. Else it stays where it is now, or takes the next free place on either side, so that it slides along a wall and never jumps.
 */
export const swings = (look: number, now: number, free: (look: number) => number): number => {
  if (free(look) >= (now ? LOOSE : TIGHT)) return 0;
  const wide = (a: number): number => Math.min(free(look + a), free(look + a - BESIDE), free(look + a + BESIDE));
  if (now && wide(now) >= LOOSE) return now;
  let best = now, most = free(look + now);
  for (const room of [wide, (a: number) => free(look + a)]) for (let by = FINE; by < Math.PI; by += FINE) for (const a of [now + by, now - by]) { const has = room(a); if (has >= ROOMY) return wrapped(a); if (has > most + 0.05) { most = has; best = wrapped(a); } }
  return best;
};
