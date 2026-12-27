import limits from "./limits.json";

/** One background start at a time. Work that a player needs goes straight to its loader. */
export const quietWork = (canStart: () => boolean) => {
  let working = false,
    queued = false,
    last = -Infinity;
  return (work: () => undefined | Promise<unknown>): boolean => {
    if (working || queued || performance.now() - last < limits.quietMs || !canStart()) return false;
    queued = true;
    const start = (room: number): void => {
      queued = false;
      if (room < limits.idleBudgetMs || !canStart()) return;
      working = true;
      last = performance.now();
      Promise.resolve()
        .then(work)
        .finally(() => {
          working = false;
        })
        .catch((e) => {
          console.warn("background work", String(e));
        });
    };
    if (typeof requestIdleCallback === "function") requestIdleCallback((deadline) => start(deadline.timeRemaining()));
    else setTimeout(() => start(Infinity));
    return true;
  };
};
