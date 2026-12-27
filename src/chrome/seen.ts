import { useEffect } from "react";

/** The keyboard of a phone lies over the page and does not make it smaller, so a list under a field would go on behind it. `--seen` is the height that is left. Nothing in CSS says it: Safari has neither `interactive-widget` nor `env(keyboard-inset-height)`. */
export const useSeen = (on: boolean): void => {
  useEffect(() => {
    const seen = window.visualViewport,
      root = document.documentElement;
    if (!on || !seen) return;
    const tell = (): void => {
      root.style.setProperty("--seen", `${Math.round(seen.height)}px`);
    };
    tell();
    seen.addEventListener("resize", tell);
    return () => {
      seen.removeEventListener("resize", tell);
      root.style.removeProperty("--seen");
    };
  }, [on]);
};
