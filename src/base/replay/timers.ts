import { time } from "./fixed-page.ts";

interface Timer {
  at: number;
  run: () => void;
}
const waiting = new Map<number, Timer>();
const last = { id: 0 };

export const fixTimers = (): void => {
  Object.assign(globalThis, {
    setTimeout: (run: () => void, ms = 0): number => {
      last.id += 1;
      waiting.set(last.id, { at: time.ms + ms, run });
      return last.id;
    },
    clearTimeout: (id: number) => waiting.delete(id),
  });
};
const first = (): [number, Timer] | undefined => [...waiting].sort(([a, x], [b, y]) => x.at - y.at || a - b)[0];
export const ring = (): void => {
  for (let next = first(); next && next[1].at <= time.ms; next = first()) {
    waiting.delete(next[0]);
    next[1].run();
  }
};
export const ringAll = (): void => {
  for (let next = first(); next; next = first()) {
    time.ms = Math.max(time.ms, next[1].at);
    ring();
  }
};
