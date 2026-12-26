import { Act } from "../chrome/act";
import { Sf } from "../chrome/glyphs";
import { Button } from "../chrome/ui/button";
import { useEffect, useSyncExternalStore } from "react";
import { useView } from "../chrome/view";
import { input } from "../controls";
import { newer } from "./newer.ts";

/** Milliseconds that the notice stays by itself. After that the menu has it. */
const STAYS = 20_000;
/** Says that a new version is there, once, when nothing is on. He can take it, send it away, or leave it: then a point on the menu button and a row in the menu keep it. */
export const Newer = () => {
  const { waits, asked, later, calm } = useSyncExternalStore(newer.on, newer.get), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large"].some(Boolean), here = waits && calm && !later && !busy;
  useEffect(() => { input.on("renew", newer.ask); }, []);
  useEffect(() => { input.layer("newer", here); }, [here]);
  useEffect(() => { if (!here) return; const t = setTimeout(newer.later, STAYS); return () => clearTimeout(t); }, [here]);
  return (
    <div role="status" className="absolute top-3.5 left-1/2 -translate-x-1/2 touch:top-17">
      {here && <div className="flex items-center gap-1.5 transition-opacity duration-300 starting:opacity-0">
        <Act action="renew" variant="pill" disabled={asked} onClick={newer.ask} className="h-9 pl-2 text-sm font-semibold touch:h-10">{asked ? "Loading" : "Update the game"}</Act>
        {!asked && <Button variant="pill" size="round" aria-label="Later" title="Later" onClick={newer.later} className="size-9 touch:size-10"><Sf name="xmark" className="size-3.5" /></Button>}
      </div>}
    </div>
  );
};
/** The point on the menu button while a new version waits there. */
export const Waits = () => { const { waits, later, calm } = useSyncExternalStore(newer.on, newer.get); return waits && (later || !calm) ? <i aria-hidden className="pointer-events-none! absolute top-0 right-0 size-2.75 rounded-full bg-tint ring-2 ring-white dark:ring-[#1c1c1e]" /> : null; };
