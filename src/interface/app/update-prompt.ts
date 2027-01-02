import { sameAsBefore } from "../../base/core/unchanged-check.ts";

export interface Moment {
  hidden: boolean;
  quiet: number;
  playing: boolean;
  later?: boolean;
  held?: boolean;
}
const QUIET = 90,
  TENTHS = 10;
export const unseen = ({ hidden, quiet, playing, later = false, held = false }: Moment): boolean =>
  !playing && !later && !held && (hidden || quiet >= QUIET);

export const touches = (now = () => performance.now()) => {
  const same = sameAsBefore();
  let last = now();
  const touch = (): void => {
    last = now();
  };
  return {
    touch,
    quiet: () => (now() - last) / 1000,
    felt: (down: Iterable<string>, look: readonly number[], moving: boolean): void => {
      if (!same([...down, ...look.map((v) => Math.round(v * TENTHS))]) || moving) touch();
    },
  };
};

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
  asked: boolean;
  later: boolean;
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
