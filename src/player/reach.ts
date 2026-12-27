const GAP = 0.28,
  TALL = 3.4,
  NEAR = 18;
export interface Body {
  x: number;
  y: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  z?: number;
  tall?: number;
}
/** The four sides of every car, wagon and tram around him, each with the height of its top. The one he is in himself has none. */
export const flanks = (bodies: Iterable<Body>, hx: number, hy: number, ground: number): number[] => {
  const out: number[] = [];
  for (const { x, y, dx, dy, front, rear, wide, z = ground, tall = TALL } of bodies) {
    const ox = hx - x,
      oy = hy - y,
      along = ox * dx + oy * dy,
      side = oy * dx - ox * dy,
      half = wide / 2;
    if (
      Math.abs(ox) > NEAR + front - rear ||
      Math.abs(oy) > NEAR + front - rear ||
      (along < front && along > rear && Math.abs(side) < half)
    )
      continue;
    const at = [
      [front, half],
      [rear, half],
      [rear, -half],
      [front, -half],
    ].map(([a, s]) => [x + dx * a - dy * s, y + dy * a + dx * s]);
    at.forEach(([ax, ay], k) => {
      const [bx, by] = at[(k + 1) % 4];
      out.push(ax, ay, bx, by, z + tall);
    });
  }
  return out;
};
export const reach = (
  hx: number,
  hy: number,
  hz: number,
  ox: number,
  oy: number,
  oz: number,
  walls: readonly number[],
  ground: (x: number, y: number) => number,
  posts: Iterable<{ x: number; y: number; r: number; low?: boolean }> = [],
  lid: (x: number, y: number) => number | null = () => null,
  /** As `flanks` gives them: over their top the camera is free. */ sides: readonly number[] = [],
): number => {
  const long = Math.hypot(ox, oy, oz);
  if (long < 1e-3) return 1;
  let best = 1;
  for (const [list, width] of [
    [walls, 4],
    [sides, 5],
  ] as const)
    for (let k = 0; k + width <= list.length; k += width) {
      const ax = list[k],
        ay = list[k + 1],
        ex = list[k + 2] - ax,
        ey = list[k + 3] - ay,
        across = ox * ey - oy * ex,
        wide = Math.hypot(ex, ey) || 1;
      if (Math.abs(across) < 1e-9) continue;
      const t = ((ax - hx) * ey - (ay - hy) * ex) / across,
        u = ((ax - hx) * oy - (ay - hy) * ox) / across,
        slack = GAP / wide,
        gap = (GAP * wide) / Math.abs(across);
      if (width === 5 && hz + oz * Math.min(1, t) > list[k + 4] + GAP) continue;
      if (t >= 0 && t - gap < best && u >= -slack && u <= 1 + slack) best = Math.max(0, t - gap);
    }
  const flat = ox * ox + oy * oy;
  for (const p of posts) {
    if (p.low) continue;
    const px = p.x - hx,
      py = p.y - hy,
      room = p.r + GAP,
      near = px * px + py * py,
      along = (px * ox + py * oy) / (flat || 1),
      off = near - along * along * flat;
    if (near < room * room || along <= 0 || off >= room * room || flat < 1e-6) continue;
    best = Math.min(best, Math.max(0, along - Math.sqrt((room * room - off) / flat)));
  }
  for (let k = 1; k <= 8; k += 1) {
    const t = k / 8;
    if (t > best) break;
    const top = lid(hx + ox * t, hy + oy * t);
    if (hz + oz * t < ground(hx + ox * t, hy + oy * t) + GAP || (top !== null && hz + oz * t > top - GAP)) {
      best = Math.max(0, t - 1 / 8);
      break;
    }
  }
  return best;
};

const TIGHT = 1.2,
  LOOSE = 1.6,
  ROOMY = 2.2,
  FINE = 0.05,
  /** So far from the wall, as an angle, that it does not fill half of the picture. */ BESIDE = 0.3,
  wrapped = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * How far round him the camera goes when something stands right behind his seat. `free` gives the metres that it has in a direction of the look.
 * It stays behind him while there is room. Else it stays where it is now, or takes the next free place on either side, so that it slides along a wall and never jumps.
 */
export const swings = (look: number, now: number, free: (look: number) => number): number => {
  if (free(look) >= (now ? LOOSE : TIGHT)) return 0;
  const wide = (a: number): number => Math.min(free(look + a), free(look + a - BESIDE), free(look + a + BESIDE));
  if (now && wide(now) >= LOOSE) return now;
  let best = now,
    most = free(look + now);
  for (const room of [wide, (a: number) => free(look + a)])
    for (let by = FINE; by < Math.PI; by += FINE)
      for (const a of [now + by, now - by]) {
        const has = room(a);
        if (has >= ROOMY) return wrapped(a);
        if (has > most + 0.05) {
          most = has;
          best = wrapped(a);
        }
      }
  return best;
};
