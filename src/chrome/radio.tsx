import { cn } from "cn";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { radio } from "../sound/music.ts";
import type { List, Station } from "../sound/songs.ts";
import { ease } from "./ease.ts";
import { Mark } from "./act";
import { Sf } from "./glyphs";
import { STAYS } from "./hud.ts";
import { sceneOf } from "./parts";
import { useShown } from "./status";
import { Button } from "./ui/button";
import { useView } from "./view";

const NAMES: Record<Station, string> = { fits: "Fits the city", today: "Today", solarpunk: "Solarpunk", cyberpunk: "Cyberpunk", old: "1890s" };
const cityOf = (list: List): Station => (list === "chase" ? "today" : list === "oldchase" ? "old" : list);
const Press = ({ says, symbol, action, run, children }: { says: string; symbol: string; action?: string; run: () => void; children?: ReactNode }) => (
  <Button variant="ghost" aria-label={says} title={says} onClick={run} className="h-10 min-w-10 gap-1 rounded-full px-2 font-normal">{action && <Mark action={action} className="size-5.5 *:*:size-5.5" />}<Sf name={symbol} className="size-5" />{children}</Button>
);
/** What plays, bottom left. It comes with each song and each press and then makes itself small, so the city stays in view. */
export const Player = () => {
  const { song, station, on, since } = useView("radio"), way = useSyncExternalStore(ease.on, () => ease.get().radio), fresh = useShown("radio", since, STAYS.song, true), [open, setOpen] = useState(false), [over, setOver] = useState(false), pad = useView("device") === "pad", busy = [useView("finding"), useView("telling"), useView("sizing"), useView("map") === "large", useView("wheel") !== null].some(Boolean), shown = !busy && way !== "never" && (fresh || open || (over && !pad));
  useEffect(() => { if (!open) return; const t = setTimeout(() => setOpen(false), STAYS.song * 1000); return () => clearTimeout(t); }, [open]);
  const city = station === "fits" ? song && cityOf(song.list) : station, scene = city ? sceneOf(city) : undefined;
  return (
    <section aria-label="Music" onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)} className={cn("relative w-10 transition-[height] duration-200 ease-sheet motion-reduce:transition-none", shown ? "h-13" : pad || way === "never" ? "h-0" : "h-10")}>
      <Button variant="pill" size="round" aria-label="Show the music" aria-expanded={shown} onClick={() => setOpen(!open)} className={cn("absolute bottom-0 left-0 transition-opacity duration-150", (shown || busy || pad || way === "never") && "pointer-events-none opacity-0")}><Sf name={on ? "music.note" : "speaker.slash.fill"} /></Button>
      <div inert={!shown} className={cn("absolute bottom-0 left-0 flex h-13 w-max origin-bottom-left items-center gap-2.5 rounded-2xl bg-card pr-1.5 pl-1.5 shadow-lift transition-[opacity,scale] duration-200 ease-sheet motion-reduce:transition-opacity", !shown && "pointer-events-none scale-96 opacity-0")}>
        {scene ? <img src={scene} alt="" draggable={false} className={cn("size-10 rounded-[0.625rem] object-cover", !on && "grayscale")} /> : <span className="grid size-10 place-items-center rounded-[0.625rem] bg-muted"><Sf name="music.note" className="size-5" /></span>}
        <div role="status" className="w-40">
          <p className="truncate text-sm leading-4.5 font-semibold">{!on ? "Music off" : song?.title ?? "Tuning in"}</p>
          <p className="truncate text-xs leading-4 text-muted-foreground">{[on ? song?.author : null, pad || !on ? NAMES[station] : null].filter(Boolean).join(" · ")}</p>
        </div>
        <Press says={on ? "Music off" : "Music on"} symbol={on ? "pause.fill" : "play.fill"} action="quiet" run={() => radio.quiet()} />
        <Press says="Next song" symbol="forward.fill" action="song" run={() => radio.next()} />
        {!pad && <Press says="Another station" symbol="antenna.radiowaves.left.and.right" run={() => radio.dial()}><span className="text-xs text-muted-foreground">{NAMES[station]}</span></Press>}
      </div>
    </section>
  );
};
