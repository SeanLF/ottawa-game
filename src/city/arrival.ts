export const PATIENCE = 4000,
  REST = 3,
  LEAST = 1,
  MOST = 8;
const SMOOTH = 20,
  BEHIND = 160;
export interface Pace {
  room: number;
  rest: number;
  usual: number;
}
export const eager: Pace = { room: MOST, rest: 0, usual: 16.7 };
export const slow = ({ usual }: Pace, frame: number) => frame > Math.max(SMOOTH, usual * 1.4);
export const paced = (pace: Pace, frame: number): Pace => {
  const { room, rest, usual } = pace;
  const next = usual + Math.max(-1, Math.min(1, (frame - usual) * 0.1));
  if (slow(pace, frame)) return { room: Math.max(LEAST, room / 2), rest: REST, usual: next };
  return rest ? { room, rest: rest - 1, usual: next } : { room: Math.min(MOST, room + 0.25), rest, usual: next };
};
export const stuck = (since: number, opened: number | null, now: number) =>
  opened !== null && now - Math.max(since, opened) > PATIENCE;
/** How long a block that is otherwise finished waits for its air photo. It only colours the ground, so after this it fades in later. */
export const PHOTO = 1500;
/** Behind the loading screen nothing is shown half done, unless no piece has moved for this long. */
export const stalled = (moved: number, now: number) => now - moved > PATIENCE;
export const ring = (i: number, j: number, x: number, y: number) => Math.max(Math.abs(i - x), Math.abs(j - y));
export const NEAR = 1,
  CROWD = 4;
export const haste = (now: number, heavy: boolean) => (heavy ? 1 : Math.min(CROWD, now + 1));
export const edge = (missing: Iterable<number>) => Math.min(Number.POSITIVE_INFINITY, ...missing);
export const order = (dx: number, dy: number, look: number) => {
  const d = Math.hypot(dx, dy);
  return d + (dx * Math.cos(look) + dy * Math.sin(look) < d * 0.5 ? BEHIND : 0);
};
/** Radians a second from which the view counts as turning, how long it must rest after that, and after how much turning without a pause the work goes on all the same (all in ms). */
const FAST = 0.35,
  RESTS = 180,
  ENOUGH = 6000,
  FULL_TURN = Math.PI * 2;
/** Says in every frame whether the view rests. What comes from far away waits for that: a turn shows a direction in which blocks reach only half as far, and building them in the middle of the turn made it stutter. */
export const rests = () => {
  let look = Number.NaN,
    at = 0,
    turned = -Infinity,
    since = 0;
  return (now: number, next: number): boolean => {
    const step = Math.abs(((((next - look) % FULL_TURN) + FULL_TURN * 1.5) % FULL_TURN) - Math.PI),
      pace = (step / Math.max(1, now - at)) * 1000;
    if (pace > FAST) {
      if (now - turned > RESTS) since = now;
      turned = now;
    }
    look = next;
    at = now;
    return now - turned > RESTS || now - since > ENOUGH;
  };
};
