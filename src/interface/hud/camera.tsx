import { cn } from "cn";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { input } from "../../base/core/controls.ts";
import { world } from "../../base/core/world-settings.ts";
import { Act } from "./action-prompt.tsx";
import { useFrame, useView } from "./view.ts";

const STAYS = 5000;
export const Camera = () => {
  const on = useSyncExternalStore(world.on, () => world.get().camera) === "photo",
    sheet = useView("sheet"),
    map = useView("map"),
    [last, press] = useState(0),
    [seen, see] = useState(false);
  useEffect(() => {
    if (on && (sheet !== "none" || map === "large")) input.run("unphoto");
  }, [on, sheet, map]);
  useEffect(() => {
    if (!on) return;
    const again = (e: Event): void => {
      if (!(e instanceof KeyboardEvent && (e.metaKey || ["Meta", "Shift", "Control", "Alt"].includes(e.key))))
        press(performance.now());
    };
    press(performance.now());
    for (const what of ["keydown", "pointerdown"]) addEventListener(what, again, true);
    return () => {
      for (const what of ["keydown", "pointerdown"]) removeEventListener(what, again, true);
    };
  }, [on]);
  useFrame(() => {
    if (on && input.down.size && performance.now() - last > 500) press(performance.now());
  });
  useEffect(() => {
    if (!on) return;
    see(true);
    const t = setTimeout(() => see(false), STAYS);
    return () => clearTimeout(t);
  }, [on, last]);
  return (
    on &&
    createPortal(
      <div
        role="status"
        className={cn(
          "fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 z-30 -translate-x-1/2 text-sm text-foreground transition-opacity duration-300",
          !seen && "pointer-events-none opacity-0",
        )}
      >
        <Act action="unphoto" variant="pill" onClick={() => input.run("unphoto")} className="h-11 px-4 font-semibold">
          Stop taking photos
        </Act>
      </div>,
      document.body,
    )
  );
};
