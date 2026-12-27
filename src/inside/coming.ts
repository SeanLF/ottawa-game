import sizes from "./doors.json" with { type: "json" };

/** How he moves, seen from the nearest door of a house. */
export interface Gait {
  /** Metres to it. */ far: number /** Metres a second that he comes nearer. */;
  nears: number;
  speed: number /** Metres over the ground. */;
  lift: number;
}
/** Milliseconds of a frame for building: while he only might come, and while he is about to. */
export const { calm: CALM, haste: HASTE } = sizes;
const { wake: WAKE, around: AROUND, ahead: AHEAD, fast: FAST, low: LOW, first: FIRST } = sizes,
  EASE = 0.3,
  TOP = 60,
  FRAMES = 60,
  STILL = 0.5;
const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
/** Follows him from step to step. */
export const gait = () => {
  const now: Gait = { far: 0, nears: 0, speed: 0, lift: 0 };
  let last: [x: number, y: number] | null = null;
  return (dt: number, x: number, y: number, lift: number, far: number): Gait => {
    if (last && dt > 0) {
      const k = 1 - Math.exp(-dt / EASE);
      now.speed += (within(Math.hypot(x - last[0], y - last[1]) / dt, TOP) - now.speed) * k;
      now.nears += (within((now.far - far) / dt, TOP) - now.nears) * k;
    }
    last = [x, y];
    return Object.assign(now, { far, lift });
  };
};
/** Whether he is no faster than somebody who runs. Nothing is prepared for him while he only races by. */
export const slow = ({ speed }: Pick<Gait, "speed">): boolean => speed < FAST;
export const down = ({ lift }: Pick<Gait, "lift">): boolean => lift < LOW;
/** Seconds until he is at the door if he goes on like this. */
const secs = ({ far, nears }: Gait): number => (nears > STILL ? far / nears : Infinity);
/** Whether he may soon stand before the door: he is on the ground, slow enough, and close to it or on his way there. */
export const comes = (g: Gait): boolean => slow(g) && down(g) && (g.far < AROUND || secs(g) < AHEAD);
/** The milliseconds of a frame that building may take while he is outside, when so many are `left` to do. It is hardly anything, more only as far as he would else stand before the door first, and a lot when he does stand there. */
export const share = (g: Gait, left: number): { ms: number; hurry: boolean } => {
  if (g.far < WAKE && down(g)) return { ms: FIRST, hurry: true };
  const time = secs(g);
  return time < AHEAD && slow(g) && down(g)
    ? { ms: Math.max(CALM, Math.min(HASTE, left / (((g.far - WAKE) / g.nears) * FRAMES))), hurry: true }
    : { ms: CALM, hurry: false };
};
