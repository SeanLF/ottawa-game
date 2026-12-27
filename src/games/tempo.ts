export interface Pace {
  stops: number;
  until: number;
  share: number;
}
const EVEN: Pace = { stops: 0, until: -9, share: 1 },
  BACK = 0.5,
  HALT = 0.05;
/** How fast the world runs at the moment `t`: nearly still at a hit, slow at an end, and then softly back to 1. In seconds of the real clock. */
export const rate = (t: number, { stops, until, share }: Pace): number => {
  if (t < stops) return HALT;
  const k = Math.max(0, Math.min(1, (t - until) / BACK));
  return share + (1 - share) * k * k * (3 - 2 * k);
};
let own = EVEN;
const now = (): number => performance.now() / 1000;
export const tempo = {
  at: (t: number): number => rate(t, own),
  halt: (seconds: number): void => {
    own = { ...own, stops: now() + seconds };
  },
  slow: (seconds: number, share: number): void => {
    own = { ...own, until: now() + seconds, share };
  },
  even: (): void => {
    own = EVEN;
  },
};
