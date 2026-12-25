import { useEffect, useSyncExternalStore } from "react";
import { Keys } from "../chrome/glyphs";
import { Button } from "../chrome/ui/button";
import { useView } from "../chrome/view";
import { input } from "../controls";
import { newer } from "./newer.ts";

export const Newer = () => {
  const { waits, asked } = useSyncExternalStore(newer.on, newer.get), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large"].some(Boolean), plays = useView("game") !== null, here = waits && !busy, keys = here && !plays;
  useEffect(() => { input.on("renew", newer.ask); }, []);
  useEffect(() => { input.layer("newer", keys); }, [keys]);
  return (
    <div role="status" className="absolute top-15 right-3.5 touch:top-17">
      {here && <Button variant="pill" size="sm" disabled={asked} onClick={newer.ask} className="rounded-full px-3 text-xs font-semibold touch:h-10">{asked ? "Loading" : "New version"}{!asked && keys && <Keys action="renew" />}</Button>}
    </div>
  );
};
