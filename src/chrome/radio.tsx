import type { Id } from "../cities/city";
import { cn } from "cn";
import { useRef, useState, useSyncExternalStore } from "react";
import { input } from "../core/controls";
import { say } from "../shell/words.ts";
import { radio } from "../sound/music.ts";
import type { List, Station } from "../sound/songs.ts";
import { ease } from "./ease.ts";
import { Mark } from "./act";
import { Dial, Music } from "./music";
import { Keys, Sf } from "./glyphs";
import { STAYS } from "./hud.ts";
import { sceneOf } from "./parts";
import { useShown } from "./status";
import { Button } from "./ui/button";
import { Popover, PopoverContent } from "./ui/popover";
import { called, Frequency } from "./frequency";
import { rove, wayOf } from "./rove.ts";
import { useThumbs } from "./thumbs";
import { useView } from "./view";

export const NAMES: Record<Station, string> = {
  fits: "Fits the city",
  live: "Live",
  today: "Today",
  solarpunk: "Solarpunk",
  cyberpunk: "Cyberpunk",
  old: "1890s",
  favourites: "Favourites",
};
export const cityOf = (list: List): Id =>
  list === "chase" || list === "live" || list === "favourites" ? "today" : list === "oldchase" ? "old" : list;
const Press = ({
  says,
  symbol,
  action,
  run,
}: {
  says: string /** Without one the words stand on the button. */;
  symbol?: string;
  action?: string;
  run: () => void;
}) => (
  <Button
    variant="ghost"
    aria-label={says}
    title={says}
    onClick={run}
    className="h-9 gap-0.5 rounded-lg px-1.5 touch:h-11 touch:min-w-11 touch:px-3"
  >
    {action && <Mark action={action} className="size-5 *:*:size-5 *:*:min-w-5" />}
    {symbol ? <Sf name={symbol} className="size-4.5" /> : <span className="px-1 text-xs font-medium">{says}</span>}
  </Button>
);
const still = (): void => {};
const Choose = ({ anchor, below = false }: { anchor: React.RefObject<HTMLElement | null>; below?: boolean }) => {
  const inside = useRef<HTMLDivElement>(null);
  useThumbs({ page: "player", inside, leads: "tiles", turn: still });
  return (
    <PopoverContent
      anchor={anchor}
      side={below ? "bottom" : "top"}
      align={below ? "end" : "start"}
      sideOffset={8}
      initialFocus={() => inside.current ?? false}
      aria-label="Music"
      onKeyDown={(e) => {
        const way = wayOf(e.nativeEvent);
        if (way && inside.current) {
          e.preventDefault();
          rove(inside.current, way);
        }
      }}
      className="max-h-[min(60dvh,var(--available-height))] w-88 max-w-(--across) overflow-hidden p-0 touch:w-108 touch:low:max-h-(--available-height) touch:low:w-184"
    >
      <Music inside={inside} />
    </PopoverContent>
  );
};
type Opens = { open: () => void; close: () => void };
const Note = ({ mute, on }: { mute: boolean; on: boolean }) => (
  <>
    <Sf name={mute ? "speaker.slash.fill" : "music.note"} />
    {!mute && !on && <i aria-hidden className="absolute h-[1.5px] w-5.5 rotate-45 rounded-full bg-current" />}
  </>
);
/** On glass the music is one of the round buttons at the top. While there is no sound, any tap starts it, this one too. */
export const Tune = ({ open: browse, close }: Opens) => {
  const at = useRef<HTMLElement>(null),
    choosing = useView("sheet") === "player",
    { on } = useView("radio"),
    mute = useView("mute");
  return (
    <section ref={at} aria-label="Music" className="relative flex">
      <Button
        variant="pill"
        size="round"
        aria-label={mute ? "No sound yet" : "Show the music"}
        aria-expanded={choosing}
        onClick={choosing ? close : mute ? undefined : browse}
      >
        <Note mute={mute} on={on} />
      </Button>
      <Popover
        open={choosing}
        onOpenChange={(open, { event }) => {
          if (!open && !at.current?.contains(event.target as Node | null)) close();
        }}
      >
        {choosing && <Choose anchor={at} below />}
      </Popover>
    </section>
  );
};
/** Never wider than the room beside the small map, whose widths are in map.ts. On a touch screen the map lies above. */
const BESIDE =
  "max-w-[calc(100vw-var(--map)-2.5rem)] data-[map=small]:[--map:12.25rem] data-[map=near]:[--map:19.5rem] max-sm:data-[map=small]:[--map:7.75rem] max-sm:data-[map=near]:[--map:12.5rem] thumbs:[--map:0rem]!";
/** What plays, bottom left, and whether there is any sound at all. It comes with each song and each press and then makes itself small, so the city stays in view. */
export const Player = ({ open: browse, close }: Opens) => {
  const at = useRef<HTMLElement>(null),
    choosing = useView("sheet") === "player";
  const { song, station, on, since, dial, dials } = useView("radio"),
    mute = useView("mute"),
    way = useSyncExternalStore(ease.on, () => ease.get().radio),
    fresh = useShown("radio", `${since} ${mute}`, STAYS.song, true),
    [over, setOver] = useState(false),
    pad = useView("device") === "pad";
  const busy = [
      choosing,
      dial !== null,
      useView("finding"),
      useView("telling"),
      useView("sizing"),
      useView("map") === "large",
      useView("wheel") !== null,
    ].some(Boolean),
    shown = !busy && (mute || (way !== "never" && (fresh || (over && !pad)))),
    small = choosing || (dial === null && !shown && !busy && (mute || (!pad && way !== "never")));
  const live = station === "live",
    near = useView("map") === "near";
  const city = station === "fits" || station === "favourites" ? song && cityOf(song.list) : live ? null : station,
    scene = city && !mute ? sceneOf(city) : undefined;
  const glass = !input.mice(),
    title = mute
      ? glass
        ? "Tap for sound"
        : pad
          ? "Press a key on the keyboard for sound"
          : "Press any key for sound"
      : !on
        ? "Music off"
        : (song?.title ?? "Tuning in"),
    line = mute
      ? ""
      : [on ? song?.author : null, NAMES[station]]
          .filter(Boolean)
          .map((one) => say(one as string))
          .join(" · ");
  return (
    <section
      ref={at}
      aria-label="Music"
      onPointerEnter={(e) => setOver(e.pointerType === "mouse")}
      onPointerLeave={() => setOver(false)}
      className={cn(
        "relative w-10 transition-[height] duration-200 ease-sheet motion-reduce:transition-none",
        shown ? "h-11" : small ? "h-10" : "h-0",
      )}
    >
      <Button
        variant="pill"
        size="round"
        aria-label={on || mute ? "Show the music" : "Music off"}
        aria-expanded={choosing}
        onClick={choosing ? close : browse}
        className={cn(
          "absolute bottom-0 left-0 transition-opacity duration-150",
          !small && "pointer-events-none opacity-0",
        )}
      >
        <Note mute={mute} on={on} />
      </Button>
      <div
        inert={!shown}
        data-map={near ? "near" : "small"}
        className={cn(
          BESIDE,
          "absolute bottom-0 left-0 flex h-11 w-max origin-bottom-left items-center gap-2 rounded-full bg-card pr-1.5 pl-1.5 shadow-lift transition-[opacity,scale] duration-200 ease-sheet motion-reduce:transition-opacity",
          mute && "h-9 px-3",
          !shown && "pointer-events-none scale-96 opacity-0",
        )}
      >
        {mute ? (
          <Sf name="speaker.slash.fill" className="size-4 shrink-0" />
        ) : live && song ? (
          <Frequency name={song.title} className="size-8 shrink-0 rounded-full text-[.6875rem]" />
        ) : scene ? (
          <img
            src={scene}
            alt=""
            draggable={false}
            className={cn("size-8 shrink-0 rounded-full object-cover", !on && "grayscale")}
          />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted">
            <Sf name={live ? "antenna.radiowaves.left.and.right" : "music.note"} className="size-4" />
          </span>
        )}
        <div role="status" className={cn("min-w-0", !mute && "max-w-52 pr-1 thumbs:low:max-w-28")}>
          <p className={cn("truncate text-[0.8125rem] leading-4", !mute && "font-semibold")}>
            {live ? called(title) : title}
          </p>
          {line && <p className="truncate text-xs leading-3.75 text-muted-foreground">{line}</p>}
        </div>
        {!mute && (
          <div className="flex shrink-0 max-lg:[&>*:not(:first-child)]:hidden thumbs:low:[&>*:not(:first-child)]:hidden">
            <Press
              says={on ? "Music off" : "Music on"}
              symbol={on ? "pause.fill" : "play.fill"}
              action="quiet"
              run={() => radio.quiet()}
            />
            <Press
              says={live ? "Next station" : "Next song"}
              symbol={live ? undefined : "forward.fill"}
              action="song"
              run={() => radio.next()}
            />
            {dials < 2 && !glass && !live && (
              <span className="flex items-center gap-1 px-1 text-xs whitespace-nowrap text-muted-foreground">
                <Keys action="song" />
                Hold for radio
              </span>
            )}
            {!pad && <Press says="Stations" symbol="antenna.radiowaves.left.and.right" run={browse} />}
          </div>
        )}
      </div>
      {dial && <Dial mode={dial} />}
      <Popover
        open={choosing}
        onOpenChange={(open, { event }) => {
          /* The button beside it closes it itself, or the same tap would open it again. */ if (
            !open &&
            !at.current?.contains(event.target as Node | null)
          )
            close();
        }}
      >
        {choosing && <Choose anchor={at} />}
      </Popover>
    </section>
  );
};
