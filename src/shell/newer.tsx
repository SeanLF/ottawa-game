import { Act } from "../chrome/act";
import { useEffect, useSyncExternalStore } from "react";
import { useView } from "../chrome/view";
import { input } from "../controls";
import { newer } from "./newer.ts";

export const Newer = () => {
  const { waits, asked } = useSyncExternalStore(newer.on, newer.get), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large"].some(Boolean), here = waits && !busy;
  useEffect(() => { input.on("renew", newer.ask); }, []);
  useEffect(() => { input.layer("newer", here); }, [here]);
  return (
    <div role="status" className="absolute top-3.5 left-1/2 -translate-x-1/2 touch:top-17">
      {here && <Act action="renew" variant="pill" disabled={asked} onClick={newer.ask} className="h-9 rounded-full pr-3.5 pl-2 text-sm font-semibold touch:h-10">{asked ? "Loading" : "New version"}</Act>}
    </div>
  );
};
