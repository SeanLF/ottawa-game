import { cn } from "cn";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { input } from "../core/controls";
import { Act, Mark } from "./act";
import { ease } from "./ease.ts";
import { Card } from "./ui/card";
import { Switch } from "./ui/switch";
import { PadGlyph, Sf } from "./glyphs";
import { logos } from "../controls/family.ts";
import { show, useView } from "./view";
import { PUBLIC } from "../core/ways.ts";
import { world } from "../core/world";
import words from "./welcome.json" with { type: "json" };

const card = "pointer-events-auto gap-0 rounded-2xl shadow-lift ring-0";
declare const __REPO__: string;
const REPO = typeof __REPO__ === "undefined" ? "" : __REPO__,
  link =
    "font-medium text-foreground underline decoration-foreground/30 underline-offset-2 outline-none hover:decoration-current focus-visible:shadow-aim";
/** The mark of GitHub, from its own Octicons (MIT). */
const github =
  "M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z";
const row = "mt-2.5 flex items-center gap-2 text-sm leading-5 text-muted-foreground";
const KEY = "welcomed",
  GUARD = 700;
export const firstCard = (still: boolean): boolean =>
  (!still || new URLSearchParams(location.search).get("guide") === "1") && localStorage.getItem(KEY) === null;
/** What this is, once, on one card. The hints of guide.json teach the rest while he plays. A key he still held from loading does not send it away, but a tap always does. */
const Welcome = ({ done }: { done: () => void }) => {
  const since = useRef(performance.now()),
    leave = () => {
      localStorage.setItem(KEY, "1");
      done();
    },
    on = () => {
      if (performance.now() - since.current >= GUARD) leave();
    };
  const other = useSyncExternalStore(ease.on, () => ease.get().tongue) === "en" ? "fr" : "en",
    swap = () => ease.wear({ tongue: other }),
    device = useView("device"),
    family = useView("family");
  /** The first press on a controller only says that it is there, or the card would be gone before he read it. */
  useEffect(() => {
    input.on("onward", () => {
      if (input.device() === device) on();
    });
  });
  const crime = useSyncExternalStore(world.on, () => world.get().crime),
    turns = () => world.set({ crime: !world.get().crime });
  useEffect(() => {
    input.on("tongue", swap);
    input.on("crime", turns);
  });
  useEffect(() => {
    input.layer("sizing", true);
    return () => input.layer("sizing", false);
  }, []);
  return (
    <Card
      role="dialog"
      data-welcome
      aria-label={words.title}
      className={cn(
        card,
        "relative m-auto block w-104 max-w-full bg-background px-6 pt-4 pb-5 low:w-full low:max-w-190 low:px-5 low:pt-3 low:pb-4",
      )}
    >
      <header className="flex items-center justify-between gap-4">
        <h2 className="text-xl leading-7 font-semibold">{words.title}</h2>
        <Act
          action="tongue"
          variant="ghost"
          size="sm"
          onClick={swap}
          className="-mr-2 text-sm text-muted-foreground touch:-mr-3.5 touch:h-11"
        >
          {other === "fr" ? "Français" : "English"}
        </Act>
      </header>
      <div className="low:grid low:grid-cols-2 low:gap-x-8">
        <div>
          {words.says.map((says) => (
            <p key={says} className="mt-1.5 text-[0.9375rem] leading-5.5 text-pretty not-first:mt-2.5 low:first:mt-0">
              {says}
            </p>
          ))}
          <p className={row}>
            {device === "pad" ? (
              <PadGlyph k="Gamepad_Special_Right" className="-m-0.75 size-6.5" />
            ) : (
              <Sf name="line.3.horizontal" className="-m-0.75 size-6.5" />
            )}
            {words.menu}
          </p>
          <p role="status" className={row}>
            <Sf
              name={device === "pad" ? logos[family] : "gamecontroller.fill"}
              className={device === "pad" ? "size-5" : "-m-0.75 size-6.5"}
            />
            {device === "pad" ? words.found.replace("{0}", input.pad()) : words.pad}
          </p>
          <p className={cn(row, "hidden thumbs:slim:flex")}>
            <Sf name="iphone.radiowaves.left.and.right" className="size-5" />
            {words.turn}
          </p>
        </div>
        <div className="flex flex-col">
          <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-muted px-3.5 py-2.5 low:mt-0">
            <Mark action="crime" />
            <span className="flex-1">
              <b className="block text-[0.9375rem] font-semibold">{words.crime}</b>
              <span className="text-sm text-muted-foreground">{words.adds}</span>
            </span>
            <Switch checked={crime} onCheckedChange={turns} />
          </label>
          <Act action="onward" size="lg" onClick={leave} className="mt-4 h-12 w-full px-4 text-base low:mt-3">
            {words.button}
          </Act>
          {PUBLIC && (
            <>
              <p className="mt-3 text-center text-xs text-muted-foreground">{words.ages}</p>
              <p className="mt-1.5 flex items-center justify-center gap-4 text-xs text-muted-foreground">
                <span>
                  A game by{" "}
                  <a href="https://seanfloyd.dev" target="_blank" rel="noopener" className={link}>
                    seanfloyd.dev
                  </a>
                </span>
                <a href="/privacy" target="_blank" className={link} rel="noopener">
                  Privacy
                </a>
                {REPO && (
                  <a href={REPO} target="_blank" rel="noopener" className={cn(link, "flex items-center gap-1")}>
                    <svg viewBox="0 0 16 16" className="size-3.5 fill-current" aria-hidden="true">
                      <path d={github} />
                    </svg>
                    Open source
                  </a>
                )}
              </p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
};
/** On a small screen it lies over everything, for there is no room beside the map. */
export const Sizing = () =>
  useView("sizing")
    ? createPortal(
        <div className="pointer-events-none fixed inset-0 z-40 flex overflow-y-auto pt-[max(.875rem,env(safe-area-inset-top))] pr-[max(.875rem,var(--side-r))] pb-[max(.875rem,env(safe-area-inset-bottom))] pl-[max(.875rem,var(--side-l))] text-foreground select-none max-lg:pointer-events-auto max-lg:bg-black/35 low:pointer-events-auto low:bg-black/35">
          <Welcome done={() => show("sizing", false)} />
        </div>,
        document.body,
      )
    : null;
