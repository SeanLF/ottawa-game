import { cn } from "cn";
import { useEffect, useState, useSyncExternalStore } from "react";
import { input } from "../controls";
import { say } from "../shell/words.ts";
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

const NAMES: Record<Station, string> = { fits: "Fits the city", live: "Live", today: "Today", solarpunk: "Solarpunk", cyberpunk: "Cyberpunk", old: "1890s" };
const cityOf = (list: List): Station => (list === "chase" || list === "live" ? "today" : list === "oldchase" ? "old" : list);
const Press = ({ says, symbol, action, run }: { says: string; symbol: string; action?: string; run: () => void }) => (
  <Button variant="ghost" aria-label={says} title={says} onClick={run} className="h-9 gap-0.5 rounded-lg px-1.5 touch:h-11 touch:min-w-11 touch:px-3">{action && <Mark action={action} className="size-5 *:*:size-5 *:*:min-w-5" />}<Sf name={symbol} className="size-4.5" /></Button>
);
/** What plays, bottom left, and whether there is any sound at all. It comes with each song and each press and then makes itself small, so the city stays in view. */
export const Player = () => {
  const { song, station, on, since } = useView("radio"), mute = useView("mute"), way = useSyncExternalStore(ease.on, () => ease.get().radio), fresh = useShown("radio", `${since} ${mute}`, STAYS.song, true), [open, setOpen] = useState(false), [over, setOver] = useState(false), pad = useView("device") === "pad";
  const busy = [useView("finding"), useView("telling"), useView("sizing"), useView("map") === "large", useView("wheel") !== null].some(Boolean), shown = !busy && way !== "never" && (fresh || open || (over && !pad)), small = !shown && !busy && (mute || (!pad && way !== "never"));
  useEffect(() => { if (!open) return; const t = setTimeout(() => setOpen(false), STAYS.song * 1000); return () => clearTimeout(t); }, [open]);
  const city = station === "fits" ? song && cityOf(song.list) : station === "live" ? "today" : station, scene = city && !mute ? sceneOf(city) : undefined;
  const glass = useView("device") === "touch" || !input.mice(), title = mute ? "No sound yet" : !on ? "Music off" : song?.title ?? "Tuning in", line = mute ? (glass ? "Tap the screen" : pad ? "Press any key on the keyboard" : "Press any key") : [on ? song?.author : null, NAMES[station]].filter(Boolean).map((one) => say(one as string)).join(" · ");
  return (
    <section aria-label="Music" onPointerEnter={(e) => setOver(e.pointerType === "mouse")} onPointerLeave={() => setOver(false)} className={cn("relative w-10 transition-[height] duration-200 ease-sheet motion-reduce:transition-none", shown ? "h-11 touch:h-13" : small ? "h-10" : "h-0")}>
      <Button variant="pill" size="round" aria-label="Show the music" aria-expanded={shown} onClick={() => setOpen(!open)} className={cn("absolute bottom-0 left-0 transition-opacity duration-150", !small && "pointer-events-none opacity-0")}><Sf name={mute ? "speaker.slash.fill" : on ? "music.note" : "pause.fill"} /></Button>
      <div inert={!shown} className={cn("absolute bottom-0 left-0 flex h-11 touch:h-13 w-max origin-bottom-left items-center gap-2 rounded-xl bg-card pr-1.5 pl-1.5 shadow-lift transition-[opacity,scale] duration-200 ease-sheet motion-reduce:transition-opacity", !shown && "pointer-events-none scale-96 opacity-0")}>
        {scene ? <img src={scene} alt="" draggable={false} className={cn("size-8 rounded-md object-cover", !on && "grayscale")} /> : <span className="grid size-8 place-items-center rounded-md bg-muted"><Sf name={mute ? "speaker.slash.fill" : "music.note"} className="size-4" /></span>}
        <div role="status" className="max-w-52 pr-1">
          <p className="truncate text-[0.8125rem] leading-4 font-semibold">{title}</p>
          <p className="truncate text-xs leading-3.75 text-muted-foreground">{line}</p>
        </div>
        {!mute && <div className="flex">
          <Press says={on ? "Music off" : "Music on"} symbol={on ? "pause.fill" : "play.fill"} action="quiet" run={() => radio.quiet()} />
          <Press says="Next song" symbol="forward.fill" action="song" run={() => radio.next()} />
          {!pad && <Press says="Another station" symbol="antenna.radiowaves.left.and.right" run={() => radio.dial()} />}
        </div>}
      </div>
    </section>
  );
};
