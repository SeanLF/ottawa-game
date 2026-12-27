import type { Id } from "../cities/city";
import { cn } from "cn";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { byId, lists, onAir, radio } from "../sound/music.ts";
import { listening } from "../sound/out.ts";
import { called, Frequency } from "./frequency";
import { type Mode, MODES, shelf, type Station } from "../sound/songs.ts";
import { world } from "../core/world.ts";
import { ease } from "./ease.ts";
import { Cues, Sf } from "./glyphs";
import type { Inside } from "./page";
import { sceneOf } from "./parts";
import { cityOf, NAMES } from "./radio";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { useView } from "./view";

const SHELF = ["fits", "today", "solarpunk", "cyberpunk", "old", "favourites"] as const;
type Shelf = (typeof SHELF)[number];
const Round = ({
  says,
  symbol,
  flip,
  pressed,
  run,
}: {
  says: string;
  symbol: string;
  flip?: boolean;
  pressed?: boolean;
  run: () => void;
}) => (
  <Button
    variant="ghost"
    aria-label={says}
    aria-pressed={pressed}
    title={says}
    onClick={run}
    className={cn("size-11 shrink-0 rounded-full p-0", pressed !== undefined && "min-h-[44px] min-w-[44px]")}
  >
    <Sf name={symbol} className={cn("size-5", flip && "-scale-x-100")} />
  </Button>
);
const Art = ({ of, symbol }: { of?: string; symbol: string }) =>
  of ? (
    <img src={of} alt="" draggable={false} className="size-10 shrink-0 rounded-md object-cover" />
  ) : (
    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted">
      <Sf name={symbol} className="size-4.5" />
    </span>
  );
const Row = ({
  at,
  playing,
  art,
  title,
  line,
  run,
}: {
  at: boolean;
  playing?: boolean;
  art?: ReactNode;
  title: string;
  line?: string;
  run: () => void;
}) => (
  <button
    type="button"
    onClick={run}
    aria-current={at || undefined}
    className={cn(
      "flex min-h-13 w-full min-w-0 items-center gap-3 rounded-xl px-2 py-1.5 text-left outline-none hover:bg-pressed in-data-[by=keys]:focus:bg-pressed in-data-[by=keys]:focus:ringing",
      at && "bg-muted",
    )}
  >
    {art}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[.9375rem] leading-5 font-semibold">{title}</span>
      {line && <span className="block truncate text-xs leading-4 text-muted-foreground">{line}</span>}
    </span>
    {playing && <Sf name="speaker.wave.2.fill" label="Playing" className="size-4.5 shrink-0" />}
  </button>
);
const LABELS: Record<Mode, string> = { songs: "Songs", radio: "Radio", off: "Off" };
const art = (of: Station, style: Id): string | undefined =>
  of === "favourites" ? undefined : sceneOf(cityOf(of === "fits" || of === "live" ? style : of));
/** The quick player of the pad and the keyboard: he holds the song key, the radio plays, and the cross goes on from there while he walks. */
export const Dial = ({ mode }: { mode: Mode }) => {
  const { song, station, tuning, dead, loved, aimed } = useView("radio"),
    style = useSyncExternalStore(world.on, () => world.get().style),
    at = mode === "radio" ? aimed : station;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [at, mode]);
  return (
    <div
      role="group"
      aria-label="Music"
      className="absolute bottom-0 left-0 z-20 flex max-h-[60dvh] w-88 max-w-(--across) flex-col rounded-2xl bg-popover p-2 text-popover-foreground shadow-sheet"
    >
      <ToggleGroup
        value={[mode]}
        onValueChange={(v) => {
          if (v[0]) radio.dial(v[0] as Mode);
        }}
        className="w-full"
      >
        {MODES.map((m) => (
          <ToggleGroupItem key={m} value={m} className="h-11 flex-1">
            {LABELS[m]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div ref={list} className="scrolls mt-1 min-h-0 overflow-y-auto">
        {mode === "radio" &&
          onAir.map(({ id, name, says }) => (
            <Row
              key={id}
              at={aimed === id}
              playing={song?.id === id && !dead.includes(id)}
              art={<Art symbol="antenna.radiowaves.left.and.right" />}
              title={name}
              line={tuning === id ? "Tuning in" : dead.includes(id) ? "No answer" : says}
              run={() => radio.tune(id)}
            />
          ))}
        {mode === "songs" &&
          shelf(loved).map((one) => (
            <Row
              key={one}
              at={station === one}
              art={<Art of={art(one, style)} symbol="heart.fill" />}
              title={NAMES[one]}
              line={station === one ? song?.title : undefined}
              run={() => radio.play(one)}
            />
          ))}
        {mode === "off" && <p className="px-2 py-3 text-[.9375rem] text-muted-foreground">Music off</p>}
      </div>
      <Cues
        actions={["dial", "undial"]}
        className="flex justify-end gap-4 px-2 pt-2 text-xs font-medium empty:hidden"
      />
    </div>
  );
};
/** The player: what plays, the stations and the songs of the list he looks at. It is one column in the panel and two on the page of the menu. */
export const Music = ({ inside, className }: { inside: Inside; className?: string }) => {
  const { song, station, on, tuning, dead, loved, never } = useView("radio"),
    { music: volume, mute } = useSyncExternalStore(ease.on, ease.get),
    style = useSyncExternalStore(world.on, () => world.get().style);
  const [seen, see] = useState<Shelf>(station === "live" ? "fits" : station),
    [view, turn] = useState<"songs" | "stations">(station === "live" ? "stations" : "songs");
  useEffect(() => {
    listening(true);
    return () => listening(false);
  }, []);
  const songs =
      seen === "favourites" ? loved.flatMap((id) => byId.get(id) ?? []) : lists[seen === "fits" ? style : seen],
    live = station === "live";
  const picture = (of: Station): string | undefined =>
    of === "favourites" ? undefined : sceneOf(cityOf(of === "fits" || of === "live" ? style : of));
  const column = (mine: typeof view): string => cn("min-w-0", view !== mine && "hidden @min-[34rem]:block");
  return (
    <div className={cn("@container flex min-h-0 flex-col overflow-hidden bg-popover", className)}>
      <div
        ref={inside}
        tabIndex={-1}
        className="scrolls min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 outline-none"
      >
        <header className="sticky top-0 z-10 -mx-2 grid bg-popover grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-2 pr-2 pl-4 @min-[34rem]:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="min-w-0">
            <p role="status" className="truncate text-[.9375rem] leading-5 font-semibold">
              {song?.title ?? (on ? "Tuning in" : "Music off")}
            </p>
            <p className="truncate text-xs leading-4 text-muted-foreground">{song?.author ?? NAMES[station]}</p>
          </div>
          <div className="flex">
            <Round
              says={live ? "Previous station" : "Previous song"}
              symbol={live ? "chevron.right" : "forward.fill"}
              flip
              run={radio.back}
            />
            <Round says={on ? "Pause" : "Play"} symbol={on ? "pause.fill" : "play.fill"} run={radio.quiet} />
            <Round
              says={live ? "Next station" : "Next song"}
              symbol={live ? "chevron.right" : "forward.fill"}
              run={radio.next}
            />
          </div>
          <ToggleGroup
            value={[view]}
            onValueChange={(v) => {
              if (!v[0]) return;
              turn(v[0] as typeof view);
              inside.current?.scrollTo(0, 0);
            }}
            className="-ml-2 w-fit @min-[34rem]:hidden"
          >
            <ToggleGroupItem value="songs" className="h-8 px-3 touch:h-11">
              Songs
            </ToggleGroupItem>
            <ToggleGroupItem value="stations" className="h-8 px-3 touch:h-11">
              Stations
            </ToggleGroupItem>
          </ToggleGroup>
          <div className="flex w-33 items-center gap-2 pr-3">
            <Round
              says={mute ? "Sound on" : "Mute all sound"}
              symbol={mute ? "speaker.slash.fill" : "speaker.wave.2.fill"}
              pressed={mute}
              run={() => ease.set({ mute: !mute })}
            />
            <Slider
              aria-label="Music volume"
              min={0}
              max={100}
              step={5}
              value={[Math.round(volume * 100)]}
              onValueChange={(v) => {
                ease.set({ music: (Array.isArray(v) ? v[0] : v) / 100 });
              }}
              className="min-w-0 flex-1"
            />
          </div>
        </header>
        <div className="grid gap-4 pt-1 @min-[34rem]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @min-[60rem]:grid-cols-[22rem_minmax(0,1fr)]">
          <nav aria-label="Stations" className={column("stations")}>
            <h3 className="px-2 pt-2 pb-1 text-sm font-semibold text-muted-foreground">Live radio</h3>
            {onAir.map(({ id, name, says }) => (
              <Row
                key={id}
                at={live && (tuning ?? song?.id) === id}
                playing={song?.list === "live" && song.id === id && on && !dead.includes(id)}
                art={<Frequency name={name} className="size-10 text-[.8125rem]" />}
                title={called(name)}
                line={tuning === id ? "Tuning in" : dead.includes(id) ? "No answer" : says}
                run={() => radio.tune(id)}
              />
            ))}
            <h3 className="px-2 pt-4 pb-1 text-sm font-semibold text-muted-foreground">Songs</h3>
            {SHELF.map((one) => (
              <Row
                key={one}
                at={!live && station === one}
                art={<Art of={picture(one)} symbol="heart.fill" />}
                title={NAMES[one]}
                run={() => {
                  see(one);
                  turn("songs");
                  if (one !== "favourites" || loved.length) radio.play(one);
                }}
              />
            ))}
          </nav>
          <section aria-label={NAMES[seen]} className={column("songs")}>
            <h3 className="px-2 pt-2 pb-1 text-sm font-semibold text-muted-foreground">{NAMES[seen]}</h3>
            {!songs.length && <p className="px-2 py-3 text-[.9375rem] text-muted-foreground">No favourites yet</p>}
            {songs.map(({ id, title, author }) => {
              const heart = loved.includes(id),
                banned = never.includes(id);
              return (
                <div key={id} className="flex items-center">
                  <div className={cn("min-w-0 flex-1", banned && "line-through opacity-45")}>
                    <Row
                      at={song?.id === id}
                      playing={song?.id === id && on}
                      title={title}
                      line={author}
                      run={() => radio.play(seen, id)}
                    />
                  </div>
                  <Button
                    variant="ghost"
                    aria-label={heart ? "Remove from favourites" : "Add to favourites"}
                    aria-pressed={heart}
                    onClick={() => radio.heart(id)}
                    className="size-11 shrink-0 rounded-full p-0"
                  >
                    <Sf name={heart ? "heart.fill" : "heart"} className="size-4.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={banned ? "Play this again" : "Never play this"}
                    title={banned ? "Play this again" : "Never play this"}
                    aria-pressed={banned}
                    onClick={() => radio.never(id)}
                    className={cn("size-11 shrink-0 rounded-full p-0", banned && "bg-muted")}
                  >
                    <Sf name="slash.circle" className="size-4.5" />
                  </Button>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
