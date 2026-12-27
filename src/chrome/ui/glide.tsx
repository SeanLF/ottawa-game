import { useEffect, useRef } from "react";
import { cn } from "cn";

const LONG = 2.5,
  MOST = 0.28,
  SQUEEZE = 0.45,
  REST = 110,
  WATCHED = ["data-here", "data-selected", "data-active", "aria-pressed", "data-by"];
/** A drop of glass: it lies on what `on` finds among its siblings, stretches along the way it goes, squeezes across, and springs back. CSS places it, this only pulls it. */
export const Glide = ({ on, className }: { on: string; className?: string }) => {
  const drop = useRef<HTMLElement>(null);
  useEffect(() => {
    const own = drop.current,
      box = own?.parentElement;
    if (!own || !box) return;
    const place = (): DOMRect | null => box.querySelector(on)?.getBoundingClientRect() ?? null,
      from = box.getBoundingClientRect();
    let last = place(),
      base = [from.left - box.scrollLeft, from.top - box.scrollTop],
      settle = 0;
    const seen = new MutationObserver(() => {
      const next = place(),
        now = box.getBoundingClientRect(),
        root = [now.left - box.scrollLeft, now.top - box.scrollTop];
      if (last && next && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const dx = next.left - root[0] - last.left + base[0],
          dy = next.top - root[1] - last.top + base[1],
          flat = Math.abs(dx) >= Math.abs(dy),
          pull = Math.min(flat ? Math.abs(dx) / (next.width * LONG) : Math.abs(dy) / (next.height * LONG * 2), MOST);
        if (pull > 0.01) {
          own.style.scale = flat ? `${1 + pull} ${1 - pull * SQUEEZE}` : `${1 - pull * SQUEEZE * 0.3} ${1 + pull}`;
          clearTimeout(settle);
          settle = window.setTimeout(() => {
            own.style.scale = "";
          }, REST);
        }
      }
      last = next;
      base = root;
    });
    seen.observe(box, { subtree: true, attributes: true, attributeFilter: WATCHED });
    return () => {
      seen.disconnect();
      clearTimeout(settle);
    };
  }, [on]);
  return <i ref={drop} aria-hidden className={cn("glide", className)} />;
};
