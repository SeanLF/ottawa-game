export interface Moment {
  hidden: boolean;
  quiet: number /** In a game, on a ride or with the police after him. */;
  playing: boolean /** He has said that it can wait. */;
  later?: boolean /** On a phone or a tablet, once the city is open. */;
  held?: boolean;
}
const QUIET = 90;
/** A new version may replace the page by itself only when nobody can mind: the tab is hidden, or nobody has touched it for a while. Never while he is playing, and never once he has said later. On a phone he comes back to the loading screen and takes it for a crash, so there it waits until he asks or opens the game again. */
export const unseen = ({ hidden, quiet, playing, later = false, held = false }: Moment): boolean =>
  !playing && !later && !held && (hidden || quiet >= QUIET);

/** Seconds since the last touch. Of a controller only a change counts, because some report a trigger as pressed that nobody holds. */
export const touches = (now = () => performance.now()) => {
  let last = now(),
    before = "";
  const touch = (): void => {
    last = now();
  };
  return {
    touch,
    quiet: () => (now() - last) / 1000,
    felt: (pad: string, moving: boolean): void => {
      if (moving || pad !== before) touch();
      before = pad;
    },
  };
};

/** A page that was left open asks for a newer version when he comes back to it, but not at every glance. */
export const seldom = (ask: () => void, every: number, now = () => performance.now()) => {
  let last = now();
  return (): void => {
    if (now() - last < every) return;
    last = now();
    ask();
  };
};

interface State {
  waits: boolean;
  asked: boolean /** The notice has gone to the menu. */;
  later: boolean /** Nothing is on that a notice would disturb. */;
  calm: boolean;
}
let state: State = { waits: false, asked: false, later: false, calm: true };
const ears = new Set<() => void>(),
  set = (more: Partial<State>): void => {
    if (Object.entries(more).every(([k, v]) => state[k as keyof State] === v)) return;
    state = { ...state, ...more };
    ears.forEach((f) => {
      f();
    });
  };
export const newer = {
  get: (): State => state,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  wait: (waits: boolean): void => set({ waits }),
  later: (): void => {
    if (state.waits && !state.asked) set({ later: true });
  },
  calm: (calm: boolean): void => set({ calm }),
  ask: (): void => {
    if (state.waits) set({ asked: true });
  },
};
