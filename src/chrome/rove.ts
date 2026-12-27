import type { Way } from "./split.ts";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** Being beside the straight line costs more than being far along it. */
const ASIDE = 3,
  SLACK = 2;
const gap = (a0: number, a1: number, b0: number, b1: number): number => Math.max(b0 - a1, a0 - b1, 0);
/** Which box a push leads to from this one, or null at the edge. Up is +1, as on a stick. */
export const nearest = (boxes: readonly Box[], from: Box, [x, y]: Way): number | null => {
  let best: number | null = null,
    least = Infinity;
  boxes.forEach((b, n) => {
    const along = x
      ? x > 0
        ? b.left - from.right
        : from.left - b.right
      : y > 0
        ? from.top - b.bottom
        : b.top - from.bottom;
    if (along < -SLACK) return;
    const cost =
      Math.max(along, 0) +
      ASIDE * (x ? gap(from.top, from.bottom, b.top, b.bottom) : gap(from.left, from.right, b.left, b.right));
    if (cost < least) {
      least = cost;
      best = n;
    }
  });
  return best;
};
const ARROWS: Record<string, Way> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] },
  LETTERS: Record<string, Way> = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] };
/** Where a key leads in a menu: the arrows, and the keys he walks with where nobody walks. */
export const wayOf = (
  { code, altKey, ctrlKey, metaKey }: Pick<KeyboardEvent, "code" | "altKey" | "ctrlKey" | "metaKey">,
  letters = true,
): Way | null => (altKey || ctrlKey || metaKey ? null : (ARROWS[code] ?? (letters ? LETTERS[code] : null) ?? null));
/** `data-stop`: there is nothing to press, but he can stand on it, as on a message. */
const FOCUS = "button:not(:disabled):not([tabindex='-1']), a[href], [data-stop]";
export const stops = (all: HTMLElement): HTMLElement[] =>
  [...all.querySelectorAll<HTMLElement>(FOCUS)].filter((e) => e.offsetParent);
/** Moves the focus inside `all` as a stick or an arrow asks. False when there is nothing to choose there. */
export const rove = (all: HTMLElement, way: Way): boolean => {
  const list = stops(all),
    now = document.activeElement;
  if (!list.length) return false;
  const at = now instanceof HTMLElement && all.contains(now) && list.includes(now) ? now : null;
  if (!at) {
    (list.find((e) => e.ariaCurrent) ?? list[0]).focus();
    return true;
  }
  const others = list.filter((e) => e !== at),
    to = nearest(
      others.map((e) => e.getBoundingClientRect()),
      at.getBoundingClientRect(),
      way,
    );
  if (to !== null) {
    others[to].focus({ preventScroll: true });
    others[to].scrollIntoView({ block: "nearest" });
  }
  return true;
};
