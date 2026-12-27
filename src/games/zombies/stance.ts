/** How he has the gun, each from 0 to 1: out of his belt, raised, being loaded, and whether his feet stand. */
export interface Stance {
  out: number;
  aim: number;
  load: number;
  stand: number;
  raised: boolean;
  shots: readonly Shot[];
  last: number;
}
export interface Shot {
  at: number;
  much: number;
}
export interface Wish {
  on: boolean;
  aims: boolean /** How far the loading is, 0 when he does not. */;
  loads: number;
  speed: number;
}
const DRAWS = 0.5,
  HASTY = 0.32,
  PUTS = 0.42,
  RAISES = 0.2,
  SNAPS = 0.11,
  SINKS = 0.25,
  OPENS = 0.16,
  CLOSES = 0.22,
  STOPS = 0.2,
  KEEPS = 1.6,
  READY = 0.6,
  SHUTS = 0.93,
  FELT = 0.8,
  WALKS = 0.35,
  UP = 0.55,
  TURNS = { over: 1.75, under: 1.35 },
  MOST = 1.3;
export const holstered = (): Stance => ({ out: 0, aim: 0, load: 0, stand: 1, raised: false, shots: [], last: -99 });
const toward = (now: number, to: 0 | 1, seconds: number, dt: number): number =>
  to ? Math.min(1, now + dt / seconds) : Math.max(0, now - dt / seconds);
export const eased = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
/** The next moment. A shot raises the gun quickly and keeps it up for a while; otherwise he lets it sink. */
export const next = (s: Stance, { on, aims, loads, speed }: Wish, t: number, dt: number): Stance => {
  const fresh = t - s.last < KEEPS,
    raised = on && s.out > READY && (aims || fresh),
    moves = speed > WALKS;
  return {
    ...s,
    raised,
    out: toward(s.out, on ? 1 : 0, on ? (aims || fresh ? HASTY : DRAWS) : PUTS, dt),
    aim: toward(s.aim, raised ? 1 : 0, raised ? (fresh ? SNAPS : RAISES) : SINKS, dt),
    load: toward(s.load, on && loads > 0 && loads < SHUTS ? 1 : 0, loads > 0 && loads < SHUTS ? OPENS : CLOSES, dt),
    stand: toward(s.stand, moves ? 0 : 1, STOPS, dt),
    shots: s.shots.filter((q) => t - q.at < FELT),
  };
};
/** What earlier shots still do to him takes some of the next one, so that fast fire does not throw his arms over his head. */
export const fired = (s: Stance, much: number, t: number): Stance => {
  const left = s.shots.reduce((a, q) => a + q.much * Math.max(0, 1 - (t - q.at) / FELT), 0);
  return { ...s, last: t, shots: [...s.shots, { at: t, much: much * (1 - Math.min(0.85, left * 0.6)) }] };
};
/** The trigger was pulled: the gun has to come up first. */
export const pulled = (s: Stance, t: number): Stance => ({ ...s, last: t });
export const ready = (s: Stance): boolean => s.out > 0.85 && s.aim > UP;
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Where his feet point while his arms stay on the target: along his way, or against it when he goes backwards. */
export const footing = (
  { look, way, speed }: { look: number; way: number; speed: number },
  aims: boolean,
  was: boolean,
): { to: number; back: boolean } => {
  if (!aims) return { to: way, back: false };
  if (speed <= WALKS) return { to: look, back: false };
  const aside = wrap(way - look),
    back = Math.abs(aside) > (was ? TURNS.under : TURNS.over),
    turn = back ? wrap(aside + Math.PI) : aside;
  return { to: wrap(look + Math.max(-MOST, Math.min(MOST, turn))), back };
};
