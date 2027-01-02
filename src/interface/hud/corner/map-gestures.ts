import type { Spot } from "./map-coordinates.ts";

interface Does {
  grab(): void;
  pull(x: number, y: number): void;
  pinch(by: number, at: Spot): void;
  drop(): void;
}
const SLACK = 4;
export const fingers = (box: HTMLElement, does: Does): (() => boolean) => {
  const held = new Map<number, Spot>();
  let moves = false,
    moved = false,
    from: Spot = { x: 0, y: 0 };
  const at = (e: PointerEvent): Spot => {
      const { left, top } = box.getBoundingClientRect();
      return { x: e.clientX - left, y: e.clientY - top };
    },
    middle = (): { x: number; y: number; far: number } => {
      const [a, b = a] = held.values();
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.hypot(a.x - b.x, a.y - b.y) };
    };
  box.addEventListener("pointerdown", (e) => {
    if (held.size > 1) return;
    box.setPointerCapture(e.pointerId);
    if (!held.size) {
      moved = false;
      from = at(e);
    }
    held.set(e.pointerId, at(e));
  });
  box.addEventListener("pointermove", (e) => {
    if (!held.has(e.pointerId)) return;
    const was = middle(),
      here = at(e);
    if (!moves && held.size < 2 && Math.hypot(here.x - from.x, here.y - from.y) < SLACK) return;
    held.set(e.pointerId, here);
    if (!moves) {
      moves = moved = true;
      does.grab();
    }
    const now = middle();
    does.pull(was.x - now.x, was.y - now.y);
    if (was.far && now.far) does.pinch(now.far / was.far, now);
  });
  for (const end of ["pointerup", "pointercancel"] as const)
    box.addEventListener(end, (e) => {
      held.delete(e.pointerId);
      if (held.size || !moves) return;
      moves = false;
      does.drop();
    });
  return () => !moved;
};
