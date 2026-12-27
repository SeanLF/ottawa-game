interface Ways {
  /** Asks for one empty WebAssembly memory. False when the browser refused. */ ask: () => boolean /** Starts watching for the next whole collection. */;
  watch: (whole: () => void) => void;
  every?: number;
  first?: number;
  most?: number;
  gap?: number;
}
/** WebKit collects its garbage only when the heap has about doubled, counted from the busiest moment, so this page stood at 11 GB with 1.5 GB in use, and at that size every frame takes three times as long. A new WebAssembly memory makes it collect everything at once: 0.13 s in the background and no frame above 41 ms. Large empty buffers did not: they only bring the small collection that looks at what is new. */
export const sweeper = ({ ask, watch, every = 25_000, first = 12_000, most = 6, gap = 100 }: Ways) => {
  let next = first,
    last = 0,
    asked = 0,
    whole = false,
    on = false,
    times = 0;
  const wait = (): void => {
    whole = false;
    watch(() => {
      whole = true;
    });
  };
  wait();
  return {
    step: (now: number): void => {
      if (whole) {
        times += 1;
        on = false;
        asked = 0;
        next = now + every;
        wait();
        return;
      }
      if (now < next || now - last < gap || asked >= most) return;
      on = true;
      last = now;
      asked = ask() ? asked + 1 : most;
    },
    told: () => ({ times, asked, on }),
  };
};
export const sweep = (every?: number) => {
  if (!/AppleWebKit/.test(navigator.userAgent) || /Chrome/.test(navigator.userAgent)) return null;
  /** The mark is let go when we ask, never before: by then it is old, and only a whole collection finds it. */
  const hold: { mark: object | null } = { mark: null },
    seen = new FinalizationRegistry<() => void>((gone) => {
      gone();
    });
  const ask = (): boolean => {
    hold.mark = null;
    try {
      new WebAssembly.Memory({ initial: 1, maximum: 65536 });
      return true;
    } catch {
      return false;
    }
  };
  return Object.assign(
    sweeper({
      ask,
      watch: (whole) => {
        hold.mark = {};
        seen.register(hold.mark, whole);
      },
      ...(every && { every }),
    }),
    { hold },
  );
};
