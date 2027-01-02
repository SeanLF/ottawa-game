import { useEffect } from "react";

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
