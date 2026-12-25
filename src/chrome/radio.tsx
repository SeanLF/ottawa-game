import { cn } from "cn";
import { type ReactNode, useEffect, useState } from "react";
import { radio } from "../sound/music.ts";
import type { List, Station } from "../sound/songs.ts";
import { Keys, Sf } from "./glyphs";
import { sceneOf } from "./parts";
import { Button } from "./ui/button";
import { useView } from "./view";

const STAYS = 9000, NAMES: Record<Station, string> = { fits: "Fits the city", today: "Today", solarpunk: "Solarpunk", cyberpunk: "Cyberpunk", old: "1890s" };
const cityOf = (list: List): Station => (list === "chase" ? "today" : list === "oldchase" ? "old" : list);
const Press = ({ says, symbol, action, run, children }: { says: string; symbol: string; action?: string; run: () => void; children?: ReactNode }) => (
  <Button variant="ghost" aria-label={says} title={says} onClick={run} className="h-10 min-w-10 gap-1.5 rounded-full px-2 font-normal"><Sf name={symbol} className="size-5" />{children}{action && <Keys action={action} className="size-5.5" />}</Button>
);
/** What plays, bottom left. It comes with each song and each press and then makes itself small, so the city stays in view. */
export const Player = () => {
  const { song, station, on, since } = useView("radio"), [open, setOpen] = useState(false), [over, setOver] = useState(false), pad = useView("device") === "pad", busy = [useView("finding"), useView("telling"), useView("sizing"), useView("map") === "large", useView("wheel") !== null].some(Boolean), shown = !busy && (open || (over && !pad));
  useEffect(() => { if (!since) return; setOpen(true); const t = setTimeout(() => setOpen(false), STAYS); return () => clearTimeout(t); }, [since]);
  const city = station === "fits" ? song && cityOf(song.list) : station, scene = city ? sceneOf(city) : undefined;
  return (
    <section aria-label="Music" onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)} className="absolute bottom-3.5 left-3.5 z-10 h-13 max-sm:bottom-24">
      <Button variant="pill" size="round" aria-label="Show the music" aria-expanded={shown} onClick={() => setOpen(!open)} className={cn("absolute bottom-0 left-0 transition-opacity duration-150", (shown || busy || pad) && "pointer-events-none opacity-0")}><Sf name={on ? "music.note" : "speaker.slash.fill"} /></Button>
      <div inert={!shown} className={cn("flex h-13 origin-bottom-left items-center gap-2.5 rounded-2xl bg-card pr-1.5 pl-1.5 shadow-lift transition-[opacity,scale] duration-200 ease-sheet motion-reduce:transition-opacity", !shown && "pointer-events-none scale-96 opacity-0")}>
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
