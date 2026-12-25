export interface Moment { hidden: boolean; quiet: number; playing: boolean }
export const QUIET = 90;
/** A new version may replace the page by itself only when nobody can mind: the tab is hidden, or nobody has touched it for a while and no game or ride is on. */
export const unseen = ({ hidden, quiet, playing }: Moment): boolean => hidden || (quiet >= QUIET && !playing);

/** Seconds since the last touch. Of a controller only a change counts, because some report a trigger as pressed that nobody holds. */
export const touches = (now = () => performance.now()) => {
  let last = now(), before = "";
  const touch = (): void => { last = now(); };
  return { touch, quiet: () => (now() - last) / 1000, felt: (pad: string, moving: boolean): void => { if (moving || pad !== before) touch(); before = pad; } };
};

/** A page that was left open asks for a newer version when he comes back to it, but not at every glance. */
export const seldom = (ask: () => void, every: number, now = () => performance.now()) => { let last = now(); return (): void => { if (now() - last < every) return; last = now(); ask(); }; };

interface State { waits: boolean; asked: boolean }
let state: State = { waits: false, asked: false };
const ears = new Set<() => void>(), set = (more: Partial<State>): void => { if (Object.entries(more).every(([k, v]) => state[k as keyof State] === v)) return; state = { ...state, ...more }; ears.forEach((f) => { f(); }); };
export const newer = {
  get: (): State => state,
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
  wait: (waits: boolean): void => set({ waits }),
  ask: (): void => { if (state.waits) set({ asked: true }); },
};
