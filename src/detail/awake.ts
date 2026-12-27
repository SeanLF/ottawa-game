/** Seconds after the last touch, key or stick until the phone may sleep, and how often that is looked at. */
const RESTS = 180,
  LOOKS = 5000,
  TAPS = ["pointerup", "touchend", "keydown"];
/** A phone dims its screen when nobody touches it, and who plays with a controller never does. So it stays on while he plays, and may sleep once he has put it down. Safari grants that only from inside a tap, so every tap asks again until it has. */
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
      .catch(() => {
        /* A nearly empty battery keeps the right to sleep. */
      })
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
