export const LINES: readonly number[] = [0, -0.7, 0.7, -1.4, 1.4, -2.1, 2.1];
const SEES = 9,
  RIGHT = 0.9,
  LEFT = 1.3,
  SWERVE = 0.8,
  CREEP = 1.7;
export interface Seen {
  lateral: number;
  need: number;
  gap: number;
}
export const free = (seen: readonly Seen[]): number[] =>
  LINES.map((off) => seen.reduce((gap, o) => (Math.abs(o.lateral - off) < o.need ? Math.min(gap, o.gap) : gap), 99));
export const flanked = (gaps: readonly number[], beside: readonly Seen[], now: number): number[] => {
  const shut = LINES.filter((off) =>
    beside.some((o) => Math.abs(o.lateral - off) < o.need && Math.abs(o.lateral - off) < Math.abs(o.lateral - now)),
  );
  return LINES.map((off, k) =>
    shut.some((s) => (s - now) * (off - now) > 0 && Math.abs(off - now) >= Math.abs(s - now)) ? 0 : gaps[k],
  );
};
export const line = (gaps: readonly number[], now: number): number => {
  let best = 0,
    most = -Infinity;
  LINES.forEach((off, k) => {
    const worth = Math.min(gaps[k], SEES) - (off < 0 ? -off * RIGHT : off * LEFT) - Math.abs(off - now) * SWERVE;
    if (worth > most) {
      most = worth;
      best = k;
    }
  });
  return best;
};
export const nearest = (off: number): number =>
  LINES.reduce((best, l, k) => (Math.abs(l - off) < Math.abs(LINES[best] - off) ? k : best), 0);
export const room = (gaps: readonly number[], now: number, goal: number): number =>
  Math.max(gaps[nearest(now)], goal === nearest(now) ? 0 : Math.min(gaps[goal], CREEP));
export interface Side {
  off: number;
  slide: number;
}
const PUSH = 2.2,
  LAG = 0.42;
export const swerve = ({ off, slide }: Side, goal: number, v: number, dt: number): Side => {
  const most = 0.12 + Math.min(1.25, v * 0.42),
    want = Math.max(-most, Math.min(most, (goal - off) / LAG)),
    next = slide + Math.max(-PUSH * dt, Math.min(PUSH * dt, want - slide));
  return Math.abs(goal - off) < 0.004 && Math.abs(next) < 0.02
    ? { off: goal, slide: 0 }
    : { off: off + next * dt, slide: next };
};
export interface Near {
  lateral: number;
  ahead: number;
  child: boolean;
}
export const calm = (near: readonly Near[], off: number): number =>
  near.reduce((pace, { lateral, ahead, child }) => {
    const clear = Math.abs(lateral - off),
      wide = child ? 2.4 : 1.4;
    return clear > wide || ahead < -0.5
      ? pace
      : Math.min(pace, (child ? 1.7 : 2.6) + clear * (child ? 0.7 : 1.4) + Math.max(0, ahead - 3) * 0.45);
  }, Infinity);
export const rings = (gap: number, v: number, lead: number, quiet: number): boolean =>
  v > 1.6 && v > lead + 1 && gap > 1.5 && gap < v * 2.4 && quiet > 6;
export const peeks = (from: number, goal: number, urgent: number, rested: number): number =>
  Math.abs(goal - from) < 0.5 || urgent < 4 || rested < 3.5 ? 0 : goal > from ? 1 : -0.6;
