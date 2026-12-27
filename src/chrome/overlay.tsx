import { Duel } from "./duel";
import { words } from "../shell/words.ts";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { cn } from "cn";
import { input } from "../core/controls";
import { me } from "../core/core";
import { day } from "../day";
import { past } from "../core/past.ts";
import { world as city } from "../core/world";
import { streetView } from "./streetview.ts";
import { whenOf } from "./when.ts";
import { type ReactElement, useRef, useSyncExternalStore } from "react";
import type { World } from "../page/chrome";
import { ease } from "./ease.ts";
import { Cues, Keys, Sf, Sign } from "./glyphs";
import { Glass } from "./glass";
import { Keep } from "./keep";
import { Levels } from "./levels";
import { type MiniMap, sized } from "./map";
import { Leaves } from "./leaves";
import { registry } from "./parts";
import type { Lesson } from "./lesson";
import { Search } from "./search";
import { Camera } from "./camera";
import { Waits } from "../shell/newer.tsx";
import { Tell } from "../shell/tell.tsx";
import { Player, Tune } from "./radio";
import { Cash, Corner, Held, Life, useShown } from "./status";
import { Settings } from "./settings";
import { Guide } from "./teach";
import { makeSpec } from "./spec";
import { Button } from "./ui/button";
import { Menu, stands } from "./menu";
import { Toaster } from "./toaster";
import { leads } from "./toasts.ts";
import { Card } from "./ui/card";
import { Skeleton } from "./ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { Till } from "../shops/till";
import { Wheel } from "../wheel/wheel";
import { bind, type Link, see, type SheetName, store, TABS, useView } from "./view";

const first = makeSpec(false, "playstation", false),
  statsSpec = first("stats"),
  gameSpec = first("game");
export interface Deeds {
  /** Takes him to something that stands somewhere. */ visit: (
    x: number,
    y: number,
  ) => void /** A place in the menu. */;
  open: (to: Link) => void;
  sheet: (name: SheetName) => void;
  tell: () => void;
  link: () => void;
  north: () => void;
  lesson: Lesson;
}
const Tip = ({
  says,
  action = "",
  side,
  off = false,
  children,
}: {
  says: string;
  action?: string;
  side?: "top" | "bottom" | "left";
  off?: boolean;
  children: ReactElement;
}) => (
  <Tooltip disabled={off}>
    <TooltipTrigger render={children} />
    <TooltipContent side={side}>
      {says}
      <Keys action={action} />
    </TooltipContent>
  </Tooltip>
);

/** On a small map under a finger, or in a narrow window, the only button is the one that makes it large. */
const BARE = "thumbs:hidden touch:hidden max-sm:hidden";
/** The small map can be switched off in Comfort; the large one always opens. */
const useBare = (): boolean => {
  const kept = useSyncExternalStore(ease.on, () => ease.get().chart),
    large = useView("map") === "large";
  return kept === "never" && !large;
};
const NEWS = 4;
/** How fast he is, beside the map, yellow when he is too fast. The limit comes in at the right edge, where the signs of a street stand, for a moment when it changes and when he gets too fast. */
const Dial = () => {
  const limit = useView("limit"),
    over = useView("over"),
    size = useView("map"),
    named = useView("named"),
    fresh = useShown("status", limit, NEWS, true),
    warned = useShown("status", over, NEWS, true),
    away = size === "large",
    beside = useView("stats") === "large";
  return (
    <>
      {limit > 0 && !away && (fresh || (over && warned)) && (
        <div
          role="img"
          aria-label={`Maximum ${limit} km/h`}
          className={cn(
            "pointer-events-none! absolute top-[28%] right-3.5 grid h-15 w-13 content-center justify-items-center rounded-[0.35rem] border-2 border-[#151515] bg-white text-[#151515] shadow-lift outline-1 outline-white transition-[translate,opacity] duration-300 ease-sheet starting:translate-x-16 starting:opacity-0 motion-reduce:transition-none low:h-12 low:w-10.5 slim:h-12 slim:w-10.5",
            over && "border-white bg-[#c8102e] text-white outline-[#c8102e]",
          )}
        >
          <span className="text-[0.5625rem] leading-none font-bold tracking-tight low:text-[0.4375rem] slim:text-[0.4375rem]">
            MAXIMUM
          </span>
          <b className="mt-0.5 text-[1.75rem] leading-none font-bold tabular-nums low:text-[1.375rem] slim:text-[1.375rem]">
            {limit}
          </b>
        </div>
      )}
      <div
        data-map={size}
        className={cn(
          sized,
          named && "info",
          "pointer-events-none! absolute right-3.5 bottom-[calc(.875rem+var(--bars))] h-auto! max-sm:bottom-[calc(var(--foot)+var(--bars))] thumbs:top-3.5 thumbs:right-auto! thumbs:bottom-auto! thumbs:left-3.5",
          away && "hidden",
        )}
      >
        <p
          className={cn(
            "absolute right-[calc(100%+0.75rem)] bottom-0 w-max leading-none transition-colors duration-200 thumbs:top-14 thumbs:right-auto thumbs:bottom-auto thumbs:left-[calc(100%+1rem)]",
            beside && "thumbs:top-[6.75rem] slim:thumbs:top-14",
            over && "text-[#ffd60a]",
          )}
        >
          <b ref={bind("pace")} className="peer text-2xl leading-none font-semibold tabular-nums empty:hidden" />
          <span className="ml-1 text-[0.8125rem] peer-empty:hidden">km/h</span>
        </p>
      </div>
    </>
  );
};
const now = (): string => whenOf(day(), city.get().hour, past());
const Where = () => {
  const when = useSyncExternalStore(city.on, now);
  const bare = useBare(),
    place = useView("place"),
    size = useView("map"),
    named = useView("named");
  return (
    <div
      data-map={size}
      className={cn(
        sized,
        named && "info",
        "[anchor-name:--where] pointer-events-none! absolute right-3.5 bottom-[calc(.875rem+var(--bars))] mb-2 h-auto! px-1 transition-[width,translate,bottom,top] duration-220 ease-sheet motion-reduce:transition-none max-sm:bottom-[calc(var(--foot)+var(--bars))] thumbs:top-[calc(var(--h)+1.2rem+var(--life,0rem))] thumbs:right-auto! thumbs:bottom-auto! thumbs:left-3.5 thumbs:translate-y-0!",
        !bare && "translate-y-[calc(-1*var(--h))]",
        size === "large" && "hidden",
      )}
    >
      <p
        ref={bind("work")}
        className="thumbs:hidden mb-0.5 text-right thumbs:text-left text-[0.8125rem] leading-tight text-balance empty:hidden"
      />
      <p className="mb-0.5 text-right text-[0.8125rem] leading-tight tabular-nums thumbs:hidden">{when}</p>
      <div className="flex justify-end gap-2 thumbs:justify-start">
        {named ? (
          <b className="shrink-0 font-semibold whitespace-nowrap">{place}</b>
        ) : (
          <Skeleton className="my-0.75 h-3 w-24 bg-white/70 motion-reduce:animate-none" />
        )}
      </div>
    </div>
  );
};
/** What the Mounties hold against him stands over the map, where their dots are. */
const Hunted = () => {
  const size = useView("map"),
    bare = useBare();
  return (
    <div
      data-map={size}
      className={cn(
        sized,
        "pointer-events-none! absolute right-3.5 bottom-[calc(.875rem+var(--bars))] h-auto! max-sm:bottom-[calc(var(--foot)+var(--bars))] thumbs:top-3.5 thumbs:right-auto! thumbs:bottom-auto! thumbs:left-3.5 thumbs:translate-y-0!",
        !bare && "translate-y-[calc(-1*var(--h))]",
        size === "large" && "hidden",
      )}
    >
      <Leaves className="absolute right-0 bottom-13 thumbs:right-auto thumbs:bottom-auto thumbs:left-[calc(100%+.75rem)] thumbs:top-0 thumbs:max-sm:top-14.5 thumbs:low:top-15" />
    </div>
  );
};
/** With a mouse the buttons of the small map come when he points at it. They keep their places and only fade, so nothing moves. The needle stays: a compass in a game is read and not pressed. On the large map it is a button, as on every map. */
const POINTED =
  "opacity-0 transition-[opacity,scale,background-color,color,box-shadow] duration-150 group-hover/map:opacity-100 group-has-focus-visible/map:opacity-100 touch:opacity-100";
const MapCard = ({ chart, north }: { chart: MiniMap; north: () => void }) => {
  const bare = useBare(),
    size = useView("map"),
    held = useView("held"),
    finds = useView("finding"),
    pad = useView("device") === "pad",
    large = size === "large",
    /** On a full screen map its buttons are those of the rest of the screen. */ knob =
      large && "compact:size-10! compact:rounded-full!",
    drawn = useView("drawn");
  return (
    <Card
      role="region"
      aria-label="Map"
      data-map={size}
      onPointerEnter={chart.enter}
      onPointerLeave={chart.leave}
      className={cn(
        sized,
        "group/map absolute right-3.5 bottom-[calc(.875rem+var(--bars))] z-10 gap-0 rounded-xl bg-[#f4f2ed] py-0 dark:bg-[#23262a] shadow-lift ring-0 transition-[width,height,bottom] duration-220 ease-sheet contain-strict has-[canvas:focus-visible]:shadow-aim motion-reduce:transition-none max-sm:bottom-[calc(var(--foot)+var(--bars))] data-[map=large]:bottom-[calc(var(--foot)+var(--under))] thumbs:data-[map=small]:top-3.5 thumbs:data-[map=small]:right-auto thumbs:data-[map=small]:bottom-auto thumbs:data-[map=small]:left-3.5",
        large && "compact:fixed! compact:inset-0! compact:z-20 compact:rounded-none compact:transition-none",
        bare && "invisible",
      )}
    >
      {!drawn && <Skeleton className="absolute inset-0 rounded-none motion-reduce:animate-none" />}
      <div
        ref={(e) => {
          e?.append(chart.element);
        }}
        className="contents"
      />
      {large && pad && held && (
        <span className="pointer-events-none absolute top-1/2 left-1/2 grid size-9 -translate-1/2 place-items-center rounded-full border-4 border-ring text-ring shadow-[0_0_0_2px_#fff,inset_0_0_0_2px_#fff,0_3px_10px_#0005]">
          <Sf name="plus" className="size-4.5" />
        </span>
      )}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 *:pointer-events-auto",
          large &&
            "compact:top-[calc(env(safe-area-inset-top)+.4375rem)] compact:right-[max(.4375rem,calc(var(--side-r)-.4375rem))] compact:bottom-[max(.4375rem,calc(env(safe-area-inset-bottom)-.4375rem))] compact:left-[max(.4375rem,calc(var(--side-l)-.4375rem))]",
        )}
      >
        {large && pad && !finds && (
          <Cues
            actions={["pan", "zoom", "upper lower", "choose", "search", "close"]}
            className="pointer-events-none! absolute right-1.75 bottom-1.75 flex w-max max-w-[calc(100%-9rem)] flex-wrap justify-end gap-x-4 gap-y-1 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium shadow-lift slim:left-1.75 slim:grid slim:w-auto slim:max-w-none slim:grid-cols-[repeat(3,auto)] slim:justify-between slim:gap-y-2 slim:rounded-2xl slim:px-4 slim:py-3 slim:text-sm"
          />
        )}
        <Levels
          className={cn(
            "absolute right-1.75 bottom-1.75 max-h-[calc(100%-6rem)] overflow-y-auto",
            large && pad && "bottom-13 slim:bottom-22",
          )}
        />
        <div className={cn("absolute bottom-1.75 left-1.75 flex gap-1.25", large && pad && !finds && "slim:bottom-22")}>
          {!pad && (
            <div className={cn("flex rounded-[7px] shadow-lift", large ? "compact:rounded-full" : [BARE, POINTED])}>
              <Tip says="Zoom the map out" action="wider" side="top">
                <Button
                  variant="pill"
                  size="corner"
                  aria-label="Zoom the map out"
                  onClick={() => input.run("wider")}
                  className={cn(
                    large && "compact:size-10! compact:rounded-l-full!",
                    "rounded-r-none! shadow-none hover:shadow-none",
                  )}
                >
                  <Sf name="minus" className="size-3.75" />
                </Button>
              </Tip>
              <Tip says="Zoom the map in" action="closer" side="top">
                <Button
                  variant="pill"
                  size="corner"
                  aria-label="Zoom the map in"
                  onClick={() => input.run("closer")}
                  className={cn(
                    large && "compact:size-10! compact:rounded-r-full!",
                    "rounded-l-none! border-l! border-border! shadow-none hover:shadow-none",
                  )}
                >
                  <Sf name="plus" className="size-3.75" />
                </Button>
              </Tip>
            </div>
          )}
          {held && (
            <div className="relative flex">
              <Tip says="Back to me" action="home" side="top">
                <Button
                  variant="pill"
                  size="corner"
                  aria-label="Back to me"
                  onClick={chart.home}
                  className={cn(knob, "text-tint")}
                >
                  <Sf name="location.fill" className="size-4" />
                </Button>
              </Tip>
              <Sign action="home" className="top-auto bottom-full mt-0 mb-1" />
            </div>
          )}
          {large && (
            <small className="pointer-events-none self-end compact:self-center rounded bg-card/85 px-1 text-[0.625rem] text-foreground/80">
              © OpenStreetMap
            </small>
          )}
        </div>
        {large ? (
          <Tip says="Look north" side="left">
            <Button
              variant="pill"
              size="corner"
              aria-label="Look north"
              onClick={north}
              className={cn(
                "absolute top-1.75 left-1.75",
                knob,
                "compact:right-1.75 compact:left-auto",
                pad ? "compact:top-13.75" : "compact:top-25.75",
              )}
            >
              <Sf ref={bind("needle")} name="location.north.fill" className="size-3.75 text-(--compass)" />
            </Button>
          </Tip>
        ) : (
          !pad && (
            <span
              aria-hidden
              className={cn("pointer-events-none! absolute top-2.5 left-2.5 grid size-5 place-items-center", BARE)}
            >
              <Sf
                ref={bind("needle")}
                name="location.north.fill"
                className="size-4 text-(--compass) drop-shadow-[0_0_1.5px_var(--card)]"
              />
            </span>
          )
        )}
        {!pad && (
          <Tip says="Street View here" side="left">
            <Button
              variant="pill"
              size="corner"
              aria-label="Street View here"
              onClick={() => window.open(streetView(me.x, me.y, me.look), "_blank", "noopener,noreferrer")}
              className={cn(
                "absolute top-10 right-1.75 touch:top-12",
                large ? [knob, "compact:top-13.75!"] : [BARE, POINTED],
              )}
            >
              <Sf name="figure.stand" className="size-4" />
            </Button>
          </Tip>
        )}
        <div className={cn("absolute top-1.75 right-1.75 flex", !large && ["thumbs:hidden", !pad && POINTED])}>
          {(large || !pad) && (
            <Tip says={large ? "Make the map small" : "Make the map large"} action="map" side="left">
              <Button
                variant="pill"
                size="corner"
                className={cn(knob)}
                aria-label={large ? "Make the map small" : "Make the map large"}
                aria-expanded={large}
                onClick={chart.toggle}
              >
                <Sf
                  name={large ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right"}
                  className="size-4.25"
                />
              </Button>
            </Tip>
          )}
          {!large && <Sign action="map" className={cn(pad && "static mt-0 translate-x-0")} />}
        </div>
      </div>
    </Card>
  );
};
/** With a controller nobody clicks these. They keep their places, so nothing jumps when he takes the mouse again. */
const kept = (on: boolean): string =>
  cn(
    "relative flex transition-opacity duration-150 motion-reduce:transition-none",
    !on && "pointer-events-none! opacity-0",
  );
export const Overlay = ({ world, chart, deeds }: { world: World; chart: MiniMap; deeds: Deeds }) => {
  useSyncExternalStore(words.on, words.get);
  const bare = useBare(),
    sun = useRef<HTMLButtonElement>(null),
    device = useView("device"),
    pad = device === "pad",
    glass = device === "touch",
    sheet = useView("sheet"),
    away = sheet === "shop" || TABS.some((one) => one === sheet),
    finds = useView("finding"),
    large = useView("map") === "large",
    off = finds || large;
  return (
    <JSONUIProvider registry={registry} store={store}>
      <TooltipProvider delay={500}>
        <div
          className="behind pointer-events-none fixed touch-pan-x touch-pan-y inset-safe text-sm text-foreground select-none *:pointer-events-auto [&>.contents>*]:pointer-events-auto [-webkit-tap-highlight-color:transparent]"
          onClick={(e) => {
            if (
              e.detail &&
              document.activeElement instanceof HTMLButtonElement &&
              e.currentTarget.contains(document.activeElement)
            )
              document.activeElement.blur();
          }}
          onKeyDown={(e) => {
            if (/^(Space|Enter|Arrow\w+|Equal|Minus)$/.test(e.code)) e.stopPropagation();
          }}
        >
          <div className={cn("contents", away && "*:invisible")}>
            <Keep>
              <Renderer spec={statsSpec} registry={registry} />
            </Keep>
            <Keep>
              <Renderer spec={gameSpec} registry={registry} />
            </Keep>
            <div
              className={cn(
                "pointer-events-none! absolute top-14.5 right-3.5 z-10 flex flex-col items-end *:pointer-events-auto touch:top-15.5 low:inset-x-0 low:top-3.5 low:items-center slim:inset-x-0 slim:top-3.5 slim:items-center",
                /** It lies over the buttons for the moment that it is there, as a banner of the phone does. */ glass &&
                  "z-30",
              )}
            >
              <Keep>
                <Toaster open={deeds.open} />
              </Keep>
            </div>
            <Keep>
              <Guide lesson={deeds.lesson} />
            </Keep>
            <Keep>
              <Glass />
            </Keep>
            <Keep>
              <Where />
            </Keep>
            <Keep>
              <Dial />
            </Keep>
            <Keep>
              <Hunted />
            </Keep>
            <Keep>
              <Duel />
            </Keep>
            <Keep>
              <Life bare={bare} />
            </Keep>
            <Keep>
              <Cash />
            </Keep>
            <Keep>
              <MapCard chart={chart} north={deeds.north} />
            </Keep>
            <div
              className={cn(
                "pointer-events-none! absolute top-3.5 right-3.5 z-20 flex items-start gap-2 *:pointer-events-auto",
                large && "compact:right-15.5 compact:[&>div:not(:first-child)]:hidden",
                finds &&
                  !pad &&
                  "touch:slim:[&>div:not(:first-child)]:hidden touch:low:[&>div:not(:first-child)]:hidden",
              )}
            >
              <div aria-hidden={pad && !finds} className={kept(!pad || finds)}>
                <Tip says="Search" action="search" side="bottom" off={finds}>
                  <div>
                    <Keep>
                      <Search
                        world={world}
                        visit={chart.visit}
                        clear={() => deeds.sheet("none")}
                        page={(to) => stands(deeds, to)}
                      />
                    </Keep>
                  </div>
                </Tip>
                <Sign action="search" off={off} className="left-4.5" />
              </div>
              <div inert={pad} className={cn(kept(!pad), "thumbs:max-lg:hidden")}>
                <Keep>
                  <Tell />
                </Keep>
              </div>
              {glass && (
                <div className={kept(true)}>
                  <Keep>
                    <Tune open={() => deeds.sheet("player")} close={() => deeds.sheet("none")} />
                  </Keep>
                </div>
              )}
              <div inert={pad && sheet !== "world"} className={kept(!pad || sheet === "world")}>
                <Tip says="World" action="world" side="bottom">
                  <Button
                    ref={sun}
                    variant="pill"
                    size="round"
                    aria-label="World"
                    aria-expanded={useView("sheet") === "world"}
                    onClick={() => deeds.sheet(see("sheet") === "world" ? "none" : "world")}
                  >
                    <Sf name="sun.max" />
                  </Button>
                </Tip>
              </div>
              <div className="relative flex">
                <Tip says="Menu" action="menu" side="bottom">
                  <Button
                    variant="pill"
                    size="round"
                    aria-label="Menu"
                    onClick={() => deeds.open(leads() ?? { tab: "game" })}
                  >
                    <Sf name="line.3.horizontal" />
                  </Button>
                </Tip>
                <Keep>
                  <Waits />
                </Keep>
                <Sign action="menu" off={off} beside="line.3.horizontal" />
              </div>
            </div>
            <Keep>
              <Settings button={sun} close={() => deeds.sheet("none")} />
            </Keep>
          </div>
          <Keep>
            <Wheel />
          </Keep>
          <Corner away={away}>
            <div className="mb-2 empty:hidden">
              <Held />
            </div>
            {!glass && (
              <Keep>
                <Player open={() => deeds.sheet("player")} close={() => deeds.sheet("none")} />
              </Keep>
            )}
          </Corner>
          <Keep>
            <Menu deeds={deeds} />
          </Keep>
          <Keep>
            <Camera />
          </Keep>
          <Keep>
            <Till />
          </Keep>
        </div>
      </TooltipProvider>
    </JSONUIProvider>
  );
};
