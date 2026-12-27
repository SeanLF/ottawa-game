const RESTS = 180,
  LOOKS = 5000,
  TAPS = ["pointerup", "touchend", "keydown"];
export const awake = (
  quiet: () => number,
  lock: Pick<WakeLock, "request"> | undefined = navigator.wakeLock,
): (() => void) => {
  let held: WakeLockSentinel | null = null,
    asks = false;
  const looks = (): void => {
    const plays = document.visibilityState === "visible" && quiet() < RESTS;
    if (!plays) {
      void held?.release().catch(() => {});
      held = null;
      return;
    }
    if (!lock || asks || (held && !held.released)) return;
    asks = true;
    lock
      .request("screen")
      .then((one) => {
        held = one;
      })
      .catch(() => {})
      .finally(() => {
        asks = false;
      });
  };
  const beat = setInterval(looks, LOOKS);
  for (const kind of TAPS) addEventListener(kind, looks, { capture: true, passive: true });
  looks();
  return () => {
    clearInterval(beat);
    for (const kind of TAPS) removeEventListener(kind, looks, true);
  };
};
