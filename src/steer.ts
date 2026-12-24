export const LINES: readonly number[] = [0, -0.7, 0.7, -1.4, 1.4, -2.1, 2.1];
const SEES = 9, RIGHT = 0.9, LEFT = 1.3, SWERVE = 0.8, CREEP = 1.7;
export interface Seen { lateral: number; need: number; gap: number }
export const free = (seen: readonly Seen[]): number[] => LINES.map((off) => seen.reduce((gap, o) => (Math.abs(o.lateral - off) < o.need ? Math.min(gap, o.gap) : gap), 99));
export const flanked = (gaps: readonly number[], beside: readonly Seen[], now: number): number[] => {
  const shut = LINES.filter((off) => beside.some((o) => Math.abs(o.lateral - off) < o.need && Math.abs(o.lateral - off) < Math.abs(o.lateral - now)));
  return LINES.map((off, k) => (shut.some((s) => (s - now) * (off - now) > 0 && Math.abs(off - now) >= Math.abs(s - now)) ? 0 : gaps[k]));
};
export const line = (gaps: readonly number[], now: number): number => {
  let best = 0, most = -Infinity;
  LINES.forEach((off, k) => {
    const worth = Math.min(gaps[k], SEES) - (off < 0 ? -off * RIGHT : off * LEFT) - Math.abs(off - now) * SWERVE;
    if (worth > most) { most = worth; best = k; }
  });
  return best;
};
export const nearest = (off: number): number => LINES.reduce((best, l, k) => (Math.abs(l - off) < Math.abs(LINES[best] - off) ? k : best), 0);
export const room = (gaps: readonly number[], now: number, goal: number): number => Math.max(gaps[nearest(now)], goal === nearest(now) ? 0 : Math.min(gaps[goal], CREEP));
export const drift = (off: number, goal: number, v: number, dt: number): number => { const most = (0.12 + Math.min(1.3, v * 0.42)) * dt; return off + Math.max(-most, Math.min(most, goal - off)); };
