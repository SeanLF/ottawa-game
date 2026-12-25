interface Ways { /** False when the browser refused. */ drop: (bytes: number) => boolean; mark: (gone: () => void) => void; every?: number; early?: number; first?: number; size?: number; most?: number; gap?: number }
/** WebKit collects its garbage only when the heap has about doubled, counted from the busiest moment, so this page stood at 11 GB with 6 GB in use. A buffer nobody writes to takes no memory, but WebKit counts it: enough of them, and it collects now, beside the frames. The first rounds follow quickly, because what loading leaves behind goes only in the second. Safari has 64 GB of addresses for all buffers of a page and the city holds about half of them, so a round may take 8 GB and no new one starts while the last is not collected: with 60 GB the whole page got "Out of memory". */
export const sweeper = ({ drop, mark, every = 120_000, early = 30_000, first = 15_000, size = 2 ** 28, most = 32, gap = 40 }: Ways) => {
  let next = first, last = 0, made = 0, gone = false, on = false, times = 0;
  mark(() => { gone = true; });
  return {
    step: (now: number): void => {
      if (!on && now < next) return;
      if (!on) { on = true; made = 0; }
      if (now - last < gap) return;
      last = now;
      if (!gone && made < most) { made = drop(size) ? made + 1 : most; return; }
      if (!gone) return;
      times += 1;
      on = gone = false;
      next = now + (times < 3 ? early : every);
      mark(() => { gone = true; });
    },
    told: () => ({ times, made }),
  };
};
/** The mark has to be held where nothing can optimise it away until the first buffer lets go of it. */
export const sweep = (every?: number) => {
  if (!/AppleWebKit/.test(navigator.userAgent) || /Chrome/.test(navigator.userAgent)) return null;
  const hold: { mark: object | null; last: ArrayBuffer | null } = { mark: null, last: null }, seen = new FinalizationRegistry<() => void>((gone) => { gone(); });
  const drop = (bytes: number): boolean => { hold.mark = null; try { hold.last = new ArrayBuffer(bytes); return true; } catch { hold.last = null; return false; } };
  return Object.assign(sweeper({ drop, mark: (gone) => { hold.mark = {}; hold.last = null; seen.register(hold.mark, gone); }, ...(every && { every, early: every }) }), { hold });
};
