/** What can be pressed. */
const PRESSED =
  'button, a[href], label, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], [role="option"], [role="radio"], [data-slot="command-item"]';
/** Milliseconds that a press shows at least, so that the shortest tap is seen. */
const SHOWS = 140;
const downs = new Map<number, { at: Element; since: number }>();
/** A browser shows a touch as pressed late or not at all, so the page marks it itself, the moment the finger lands. */
export const presses = (): void => {
  addEventListener(
    "pointerdown",
    (e) => {
      const at = e.target instanceof Element ? e.target.closest(PRESSED) : null;
      if (!at || at.matches(':disabled, [aria-disabled="true"]')) return;
      at.toggleAttribute("data-down", true);
      downs.set(e.pointerId, { at, since: performance.now() });
    },
    true,
  );
  for (const end of ["pointerup", "pointercancel"] as const)
    addEventListener(
      end,
      (e) => {
        const was = downs.get(e.pointerId);
        if (!was) return;
        downs.delete(e.pointerId);
        setTimeout(
          () => {
            if (![...downs.values()].some((d) => d.at === was.at)) was.at.removeAttribute("data-down");
          },
          Math.max(0, SHOWS - (performance.now() - was.since)),
        );
      },
      true,
    );
};
