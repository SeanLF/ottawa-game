export interface Spot { x: number; y: number }
export interface Chase { eyes: number; walks: number; runs: number; holds: number; grips: number; escapes: number; arrives: number }
export type Duty = "walks" | "hails" | "runs" | "catches";

const WALKS = 3.6, HAILS = 1.7, PACE = 1.2;
/** Whether an officer sees him: near enough, and no wall between them. */
export const sees = (from: Spot, to: Spot, eyes: number, wall: (x: number, y: number) => boolean): boolean => {
  const far = Math.hypot(to.x - from.x, to.y - from.y), n = Math.ceil(far / PACE);
  if (far > eyes) return false;
  for (let k = 1; k < n; k += 1) if (wall(from.x + ((to.x - from.x) * k) / n, from.y + ((to.y - from.y) * k) / n)) return false;
  return true;
};
/** At one leaf an officer walks towards him and calls now and then; from two on they run. Within reach it is a hand on the shoulder. */
export const duty = ({ leaves, far, since, t, sees: seen }: { leaves: number; far: number; since: number; t: number; sees: boolean }, { holds }: Chase): { does: Duty; since: number } => {
  if (seen && far < holds) return { does: "catches", since: t };
  if (leaves > 1) return { does: "runs", since };
  const turn = (t - since) % (WALKS + HAILS);
  return seen && turn < HAILS ? { does: "hails", since: t - turn } : { does: "walks", since };
};
/** Since when a hand is on his shoulder. Whoever rides fast enough gets out of it. */
export const gripped = (since: number | null, near: boolean, speed: number, t: number, { escapes }: Chase): number | null => (near && speed < escapes ? since ?? t : null);
/** Where an officer steps into the street: about that far away, in front of him if there is a place, and for the next one from the other end. */
export const post = <T extends Spot>(places: readonly T[], me: Spot, look: number, away: number, others: readonly Spot[]): T | null => {
  let best: T | null = null, least = away * 0.5;
  for (const p of places) {
    const far = Math.hypot(p.x - me.x, p.y - me.y), way = Math.atan2(p.y - me.y, p.x - me.x);
    if (far < away * 0.6 || far > away * 1.5) continue;
    const beside = others.length ? Math.max(...others.map((o) => Math.cos(way - Math.atan2(o.y - me.y, o.x - me.x)))) : -Math.cos(way - look), worth = Math.abs(far - away) * 0.4 + (1 + beside) * away * 0.15;
    if (worth < least) { least = worth; best = p; }
  }
  return best;
};
/** Where on the edge of the picture an arrow stands: `null` while the officer is in the picture. Left is negative. */
export const aside = (me: Spot, look: number, at: Spot, half: number): number | null => { const turn = Math.atan2(at.y - me.y, at.x - me.x) - look, off = -Math.atan2(Math.sin(turn), Math.cos(turn)); return Math.abs(off) < half ? null : off; };
