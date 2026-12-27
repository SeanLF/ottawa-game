import { apart, boxOf, type Drawing, type Mark, NEAR, type Paving, type Spot, wayOf } from "./places.ts";

export interface Bench {
  x: number;
  y: number;
  face: number;
  luck: number;
}
export interface Fixtures {
  crossings: Mark[];
  benches: Bench[];
}
export const BENCH = { w: 0.95, h: 0.4 };
const PAINT = 10;
const GRID = 2,
  AWAY = [7.5, 9, 10.5, 12, -7.5, -9, -10.5, -12],
  SEAT = [3.5, -3.5, 5, -5, 6.5, -6.5],
  BACK = -0.6,
  LEAST = 3.4,
  MOST = 7,
  APART = 40,
  SUBJECT: Record<string, string> = { school: "paint-pencils", playground: "paint-fish", market: "paint-tulips" };
/** From one kerb to the other through this point, or null when it is no plain way here. */
const across = (
  stone: Paving["stone"],
  x: number,
  y: number,
  along: number,
): { x: number; y: number; wide: number } | null => {
  const c = -Math.sin(along),
    s = Math.cos(along),
    ends = [1, -1].map((side) => {
      let d = 0;
      while (d < MOST && stone(x + c * side * d, y + s * side * d) > 0.02) d += 0.1;
      return d;
    }),
    wide = ends[0] + ends[1],
    mid = (ends[0] - ends[1]) / 2;
  return stone(x, y) > 0 && wide >= LEAST && wide <= MOST ? { x: x + c * mid, y: y + s * mid, wide } : null;
};
/** What the neighbours painted to stay: a crossing where the way passes a school, a playground or the market, and a bench beside it. The same in every season and after every rain. */
export const fixturesIn = (
  i: number,
  j: number,
  wide: number,
  drawings: readonly Drawing[],
  spots: readonly Spot[],
  { stone, free }: Paving,
): Fixtures => {
  const out: Fixtures = { crossings: [], benches: [] },
    paved: [number, number][] = [];
  for (let a = GRID / 2; a < wide; a += GRID)
    for (let b = GRID / 2; b < wide; b += GRID)
      if (stone(i * wide + a, j * wide + b) > 1.4) paved.push([i * wide + a, j * wide + b]);
  const within = (x: number, y: number, room: number): boolean =>
      Math.min(x - i * wide, y - j * wide, (i + 1) * wide - x, (j + 1) * wide - y) > room,
    clear = (x: number, y: number, a: number, half: number, room: number): boolean =>
      [-1, 0, 1].every((k) => free(x + Math.cos(a) * half * k, y + Math.sin(a) * half * k, room));
  for (const [kind, x, y, reach] of spots) {
    const which = drawings.findIndex((d) => d.id === SUBJECT[kind]),
      near = paved
        .map(([a, b]) => [a, b, Math.hypot(a - x, b - y) - reach])
        .filter((p) => p[2] < NEAR)
        .sort((a, b) => Math.abs(a[2]) - Math.abs(b[2]))[0];
    if (which < 0 || !near || out.crossings.some((c) => Math.hypot(c.x - near[0], c.y - near[1]) < APART)) continue;
    const [px, py] = near,
      along = wayOf(stone, px, py),
      c = Math.cos(along),
      s = Math.sin(along);
    for (const d of AWAY) {
      const spot = across(stone, px + c * d, py + s * d, along),
        sides = [-1.4, 1.4].map((q) => across(stone, px + c * (d + q), py + s * (d + q), along));
      if (
        !spot ||
        sides.some((o) => !o || Math.abs(o.wide - spot.wide) > 0.8) ||
        !within(spot.x, spot.y, 3.5) ||
        !clear(spot.x, spot.y, along + Math.PI / 2, spot.wide / 3, 1.8)
      )
        continue;
      out.crossings.push({
        x: spot.x,
        y: spot.y,
        turn: along + Math.PI / 2,
        which,
        size: (spot.wide - 0.3) / drawings[which].metres[0],
        fresh: 1,
        ink: PAINT,
      });
      break;
    }
    for (const d of SEAT)
      for (const side of [1, -1]) {
        if (out.benches.some((b) => Math.hypot(b.x - px, b.y - py) < APART / 2)) continue;
        const qx = px + c * d,
          qy = py + s * d,
          nx = -s * side,
          ny = c * side;
        let e = 0;
        while (e < MOST && stone(qx + nx * e, qy + ny * e) > BACK) e += 0.1;
        const bx = qx + nx * e,
          by = qy + ny * e;
        if (
          e >= MOST ||
          !within(bx, by, 2) ||
          !clear(bx, by, along, 0.7, 1.4) ||
          !out.crossings.every((k) => apart(boxOf(k, drawings), { x: bx, y: by, c, s, ...BENCH }, 0.3))
        )
          continue;
        out.benches.push({
          x: bx,
          y: by,
          face: Math.atan2(-ny, -nx),
          luck: Math.abs(Math.sin(bx * 12.9 + by * 78.2) * 43758.5) % 1,
        });
      }
  }
  return out;
};
