import rules from "./rules.json" with { type: "json" };

export interface Pace {
  late: number;
  rate: number;
}
const { ride, live } = rules;
const reach = (gap: number): number => Math.sqrt(2 * ride.brake * Math.max(0, gap - ride.gap));
export const keep = (
  { late, rate }: Pace,
  v: number,
  dt: number,
  { gap = Infinity, goal = 0 }: { gap?: number; goal?: number } = {},
): Pace => {
  const behind = late - goal,
    moving = v > 0.05;
  let want =
    behind > 0.4
      ? Math.min(moving ? ride.catch : ride.rush, 1 + behind * 0.2)
      : behind < -0.4
        ? Math.max(0.35, 1 + behind * 0.05)
        : 1;
  if (moving) want = Math.min(want, Math.max(1, ride.most / v), reach(gap) / v);
  const own = Math.max(v, 1.5),
    hard = gap < ride.gap * 1.5 || reach(gap) < rate * v - 2,
    next = moving
      ? Math.max(rate - ((hard ? ride.hard : ride.brake) / own) * dt, Math.min(rate + (ride.start / own) * dt, want))
      : want,
    then = late + (1 - next) * dt;
  return Math.abs(behind) <= 0.4 && gap > ride.ahead && Math.abs(next - 1) < 0.02
    ? { late: late + (goal - late) * Math.min(1, dt), rate: 1 }
    : { late: then, rate: Math.max(0, next) };
};
export const fits = (late: number): boolean => late > -live.early && late < live.late;
export const fresh = (reported: number, now: number): boolean => now - reported < live.stale;
export const resumes = (now: number, reached: number, dwell: number): Pace => ({
  rate: 1,
  late: now - reached - dwell,
});
export const swaps = (goal: number, late: number, stood: boolean, outOfSight: boolean, ended: boolean): boolean =>
  Math.abs(goal - late) > live.slew && (!stood || outOfSight || ended);
