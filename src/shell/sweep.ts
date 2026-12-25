interface Ways { /** Asks for a buffer nobody writes to. False when the browser refused. */ drop: (bytes: number) => boolean; /** Starts watching for the next whole collection. */ watch: (whole: () => void) => void; /** Lets go of the buffers. */ rest: () => void; every?: number; early?: number; first?: number; size?: number; most?: number; gap?: number }
/** WebKit collects its garbage only when the heap has about doubled, counted from the busiest moment, so this page stood at 11 GB with 3 GB in use, and at that size every frame takes three times as long. A buffer nobody writes to takes no memory, but WebKit counts it: enough of them, and it collects. Rounds go on until the old garbage is gone too: a small collection only looks at what is new and freed nothing. */
export const sweeper = ({ drop, watch, rest, every = 120_000, early = 30_000, first = 15_000, size = 2 ** 28, most = 64, gap = 40 }: Ways) => {
  let next = first, last = 0, made = 0, whole = false, on = false, times = 0;
  return {
    step: (now: number): void => {
      if (!on && now < next) return;
      if (!on) { on = true; whole = false; made = 0; watch(() => { whole = true; }); }
      if (now - last < gap) return;
      last = now;
      if (!whole && made < most) { made = drop(size) ? made + 1 : most; if (made === most) rest(); return; }
      if (!whole) return;
      rest();
      times += 1;
      on = false;
      next = now + (times < 3 ? early : every);
    },
    told: () => ({ times, made }),
  };
};
/** How many buffers are held at once. They have to outlive the small collections, or WebKit never sees the heap as full; Safari gives a page 64 GB of addresses and the city needs about 34 of them. */
const HELD = 24;
/** The old mark is let go once a small collection has passed over it, for from then on only a whole one finds it. */
export const sweep = (every?: number) => {
  if (!/AppleWebKit/.test(navigator.userAgent) || /Chrome/.test(navigator.userAgent)) return null;
  const hold: { old: object | null; held: ArrayBuffer[] } = { old: null, held: [] }, seen = new FinalizationRegistry<() => void>((gone) => { gone(); });
  const drop = (bytes: number): boolean => { try { hold.held.push(new ArrayBuffer(bytes)); } catch { return false; } if (hold.held.length > HELD) hold.held.shift(); return true; };
  const watch = (whole: () => void): void => { hold.old = {}; seen.register(hold.old, whole); seen.register({}, () => { hold.old = null; }); };
  return Object.assign(sweeper({ drop, watch, rest: () => { hold.held.length = 0; }, ...(every && { every, early: every }) }), { hold });
};
