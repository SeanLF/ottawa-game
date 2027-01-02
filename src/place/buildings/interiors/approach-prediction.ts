import sizes from "./doors.json" with { type: "json" };

export interface Gait {
  far: number;
  nears: number;
  speed: number;
  lift: number;
}
export const { calm: CALM, haste: HASTE } = sizes;
const {
    wake: WAKE,
    around: AROUND,
    close: CLOSE,
    ahead: AHEAD,
    fast: FAST,
    low: LOW,
    first: FIRST,
    left: LEFT,
  } = sizes,
  EASE = 0.3,
  TOP = 60,
  FRAMES = 60,
  STILL = 0.5;
const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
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
export const slow = ({ speed }: Pick<Gait, "speed">): boolean => speed < FAST;
export const left = (far: number, called: boolean): boolean => far > LEFT.far && !called;
export const leaving = (around = AROUND) => {
  let calm = 0;
  return (dt: number, g: Gait): boolean => {
    calm = g.nears > STILL || g.far < around + LEFT.beyond ? 0 : calm + dt;
    return calm >= LEFT.calm && g.far > g.speed * LEFT.back;
  };
};
export const down = ({ lift }: Pick<Gait, "lift">): boolean => lift < LOW;
const secs = ({ far, nears }: Gait): number => (nears > STILL ? far / nears : Infinity);
export const comes = (g: Gait, around = AROUND): boolean => slow(g) && down(g) && (g.far < around || secs(g) < AHEAD);
export interface Nearing {
  far: () => number;
  comes: boolean;
  stands: boolean;
}
export const nearings = new Set<Nearing>();
export const takes = (own: Nearing, all: Iterable<Nearing>, around: number): boolean => {
  const far = own.far();
  if (far < around) return true;
  for (const one of all) if (one !== own && (one.stands || (one.comes && one.far() <= far))) return false;
  return true;
};
export const share = (g: Gait, left: number): { ms: number; hurry: boolean } => {
  if (g.far < WAKE && down(g)) return { ms: FIRST, hurry: true };
  const time = secs(g);
  return time < AHEAD && slow(g) && down(g)
    ? { ms: Math.max(CALM, Math.min(HASTE, left / (((g.far - WAKE) / g.nears) * FRAMES))), hurry: true }
    : g.far < CLOSE && slow(g) && down(g)
      ? { ms: HASTE, hurry: true }
      : { ms: CALM, hurry: false };
};
