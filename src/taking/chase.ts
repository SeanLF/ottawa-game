export interface Spot {
  x: number;
  y: number;
}
export interface Chase {
  /** From this speed on nobody can take hold of who rides. */ brisk: number;
  eyes: number;
  walks: number /** At one leaf, until he is this near: */;
  jogs: number;
  strolls: number;
  runs: number;
  holds: number;
  grips: number;
  escapes: number;
  arrives: number;
  trots: number;
  gallops: number;
  leans: number;
}
export interface Force {
  foot: number;
  horse: number;
}
export type Duty = "walks" | "hails" | "runs" | "catches" | "aims";

/** How near those who wait their turn come, and how far they keep from one another. */
export const RING = { horse: 6 },
  ROOMY = { foot: 1.9, horse: 3 };
const NEARLY = 3,
  BRAKES = 5,
  WALKS = 6,
  HAILS = 1.3,
  PACE = 1.2,
  ARROWS = 3,
  BY_HIM = 7;
/** Whether an officer sees him: near enough, and no wall between them. */
export const sees = (from: Spot, to: Spot, eyes: number, wall: (x: number, y: number) => boolean): boolean => {
  const far = Math.hypot(to.x - from.x, to.y - from.y),
    n = Math.ceil(far / PACE);
  if (far > eyes) return false;
  for (let k = 1; k < n; k += 1)
    if (wall(from.x + ((to.x - from.x) * k) / n, from.y + ((to.y - from.y) * k) / n)) return false;
  return true;
};
/** Whether a rider who has turned back may be taken off the street: nobody here sees him any more. */
export const departs = (me: Spot, p: Spot, wall: (x: number, y: number) => boolean): boolean =>
  Math.hypot(p.x - me.x, p.y - me.y) > 10 && !sees(me, p, 60, wall);
/** At one leaf an officer walks towards him and calls now and then; from two on they run. Within reach it is a hand on the shoulder. */
export const duty = (
  {
    leaves,
    far,
    since,
    t,
    sees: seen,
    rides = false,
  }: { leaves: number; far: number; since: number; t: number; sees: boolean; rides?: boolean },
  { holds, leans }: Chase,
  aim: { leaves: number; range: number } | null = null,
): { does: Duty; since: number } => {
  if (seen && far < (rides ? leans : holds)) return { does: "catches", since: t };
  if (aim && !rides && seen && leaves >= aim.leaves && far < aim.range) return { does: "aims", since: t };
  if (rides || leaves > 1) return { does: "runs", since };
  const turn = (t - since) % (WALKS + HAILS);
  return seen && turn < HAILS ? { does: "hails", since: t - turn } : { does: "walks", since };
};
/** How fast a horse goes: it gallops down an open street towards him, trots where it must look for him, and comes to a stand beside whoever stands. `his` is how fast he goes himself. */
export const gait = (far: number, seen: boolean, his: number, { trots, gallops }: Chase): number =>
  !seen ? trots : Math.min(gallops, his + Math.sqrt(2 * BRAKES * Math.max(0, far - NEARLY)));
/** Whom to send next: horses before anybody else on foot, as many as this many leaves ask for. */
export const missing = (comes: readonly Force[], leaves: number, out: Force): keyof Force | null => {
  const want = comes[Math.min(comes.length, leaves) - 1];
  return !want
    ? null
    : out.foot + out.horse === 0 && want.foot
      ? "foot"
      : out.horse < want.horse
        ? "horse"
        : out.foot < want.foot
          ? "foot"
          : null;
};
/** Which way a rider goes: towards the place, but with room to every other horse. */
export const apart = (p: Spot, goal: Spot, others: readonly Spot[], room: number): number => {
  const far = Math.hypot(goal.x - p.x, goal.y - p.y) || 1;
  let dx = (goal.x - p.x) / far,
    dy = (goal.y - p.y) / far;
  for (const o of others) {
    const ax = p.x - o.x,
      ay = p.y - o.y,
      d = Math.hypot(ax, ay);
    if (d < 0.01 || d >= room) continue;
    const force = (1.8 * (room - d)) / room / d;
    dx += ax * force;
    dy += ay * force;
  }
  return Math.atan2(dy, dx);
};
/** One of them lays a hand on his shoulder; whoever comes after waits round him. */
export const waitsRound = (far: number, others: readonly number[], ring: number): boolean =>
  far < ring && others.some((o) => o < far);
/** Since when somebody is near enough to lay a hand on his shoulder. */
export const gripped = (since: number | null, near: boolean, t: number): number | null => (near ? (since ?? t) : null);
/** How long they must be that near. In full ride it takes longer, so a sharp turn still gets him out of it. */
export const patience = (speed: number, { grips, escapes }: Chase, rides = true): number =>
  speed < escapes ? grips : grips * (rides ? 3.5 : 2);
/** Only the nearest few of them get an arrow, and nobody who already stands beside him. */
export const pointed = <T extends { far: number }>(all: readonly T[]): T[] =>
  all
    .filter(({ far }) => far > BY_HIM)
    .sort((a, b) => a.far - b.far)
    .slice(0, ARROWS);
/** Where an officer steps into the street: about that far away, in front of him if there is a place, and for the next one from the other end. */
export const post = <T extends Spot>(
  places: readonly T[],
  me: Spot,
  look: number,
  away: number,
  others: readonly Spot[],
): T | null => {
  let best: T | null = null,
    least = away * 0.5;
  for (const p of places) {
    const far = Math.hypot(p.x - me.x, p.y - me.y),
      way = Math.atan2(p.y - me.y, p.x - me.x);
    if (far < away * 0.6 || far > away * 1.5) continue;
    const beside = others.length
        ? Math.max(...others.map((o) => Math.cos(way - Math.atan2(o.y - me.y, o.x - me.x))))
        : -Math.cos(way - look),
      worth = Math.abs(far - away) * 0.4 + (1 + beside) * away * 0.15;
    if (worth < least) {
      least = worth;
      best = p;
    }
  }
  return best;
};
/** Where on the edge of the picture an arrow stands: `null` while the officer is in the picture. Left is negative. */
export const aside = (me: Spot, look: number, at: Spot, half: number): number | null => {
  const turn = Math.atan2(at.y - me.y, at.x - me.x) - look,
    off = -Math.atan2(Math.sin(turn), Math.cos(turn));
  return Math.abs(off) < half ? null : off;
};
