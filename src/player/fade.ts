const SOFT = 0.35,
  HOLD = 2500,
  LEAST = 3;
/** A short cross-fade: the last picture stays on top while the place below it changes, and goes away when the new place is there. */
export const fade = (view: HTMLCanvasElement, source: HTMLCanvasElement | OffscreenCanvas) => {
  const over = document.createElement("canvas"),
    pen = over.getContext("2d");
  Object.assign(over.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100dvh",
    pointerEvents: "none",
    opacity: "0",
    visibility: "hidden",
  });
  view.after(over);
  let move: (() => void) | null = null,
    ready: (() => boolean) | null = null,
    since = 0,
    count = 0;
  over.addEventListener("transitionend", () => {
    if (!ready) {
      over.style.visibility = "hidden";
      over.width = over.height = 1;
    }
  });
  return {
    to: (go: () => void, there: () => boolean): void => {
      move = go;
      ready = there;
    },
    busy: () => move !== null || ready !== null,
    /** Call this right after a frame is drawn, while its picture can still be read. */
    drawn: (now: number): void => {
      if (move) {
        over.width = source.width;
        over.height = source.height;
        pen?.drawImage(source, 0, 0);
        Object.assign(over.style, { transition: "none", opacity: "1", visibility: "visible" });
        move();
        move = null;
        since = now;
        count = 0;
        return;
      }
      if (!ready) return;
      count += 1;
      if (count < LEAST || (!ready() && now - since < HOLD)) return;
      ready = null;
      Object.assign(over.style, { transition: `opacity ${SOFT}s ease-out`, opacity: "0" });
    },
  };
};
export type Fade = ReturnType<typeof fade>;
