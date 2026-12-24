export type Spot = [kind: string, x: number, y: number, reach: number];
export interface Drawing { id: string; metres: [wide: number, high: number]; at: [u: number, v: number, wide: number, high: number] }
export interface Mark { x: number; y: number; turn: number; which: number; fresh: number }
export interface Paving { stone: (x: number, y: number) => number; free: (x: number, y: number, room: number) => boolean }
export const STEP = 14, RIM = 0.3;
const RATE: Record<string, number> = { playground: 0.8, school: 0.65, market: 0.5 }, HOME = 0.09, FADE = 38, TRIES = 4;
export const toss = (a: number, b: number, salt: number): number => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(salt, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const eager = (x: number, y: number, spots: readonly Spot[]): number => spots.reduce((most, [kind, a, b, reach]) => Math.max(most, (RATE[kind] ?? 0) * Math.max(0, Math.min(1, 1 - (Math.hypot(x - a, y - b) - reach) / FADE))), HOME);
export const weave = (many: number): number => {
  let best = 1, most = 0;
  for (let m = 1; m < many; m += 1) {
    let least = Infinity;
    for (let a = -8; a <= 8; a += 1) for (let b = -8; b <= 8; b += 1) if ((a || b) && (a + m * b) % many === 0) least = Math.min(least, Math.hypot(a, b));
    if (least > most) { most = least; best = m; }
  }
  return best;
};
export const marksIn = (west: number, south: number, wide: number, drawings: readonly Drawing[], spots: readonly Spot[], { stone, free }: Paving, round = 0): Mark[] => {
  const out: Mark[] = [], many = drawings.length, m = weave(many);
  for (let a = Math.ceil(west / STEP); a * STEP < west + wide; a += 1) for (let b = Math.ceil(south / STEP); b * STEP < south + wide; b += 1) {
    if (toss(a, b, 1 + round) >= eager((a + 0.5) * STEP, (b + 0.5) * STEP, spots)) continue;
    const which = (((a + m * b + round) % many) + many) % many, [w, h] = drawings[which].metres, half = Math.hypot(w, h) / 2;
    for (let k = 0; k < TRIES; k += 1) {
      const x = (a + 0.15 + 0.7 * toss(a, b, 20 + k)) * STEP, y = (b + 0.15 + 0.7 * toss(a, b, 40 + k)) * STEP, turn = toss(a, b, 60 + k) * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
      if (stone(x, y) < RIM || ![[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]].every(([p, q]) => stone(x + (c * p * w - s * q * h) / 2, y + (s * p * w + c * q * h) / 2) > RIM) || !free(x, y, half)) continue;
      out.push({ x, y, turn, which, fresh: 0.72 + 0.28 * toss(a, b, 80) });
      break;
    }
  }
  return out;
};
