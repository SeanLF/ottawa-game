import { JSONUIProvider, Renderer } from "@json-render/react";
import { cn } from "cn";
import { type ReactElement, useMemo, useRef } from "react";
import type { World } from "../chrome";
import { layered } from "../controls";
import { keyOn } from "../controls/family.ts";
import { Cue, Cues, Keys, PadGlyph, Sf } from "./glyphs";
import { type MiniMap, sized } from "./map";
import { registry } from "./parts";
import type { Lesson } from "./lesson";
import { Search } from "./search";
import { Tell } from "../shell/tell.tsx";
import { Settings } from "./settings";
import { makeSpec } from "./spec";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { Skeleton } from "./ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { bind, see, type SheetName, store, useView } from "./view";

const first = makeSpec(false, "playstation"), statsSpec = first("stats"), guideSpec = first("guide"), inSheet = layered("sheet");
export interface Deeds { sheet: (name: SheetName) => void; north: () => void; lesson: Lesson }
const Tip = ({ says, action = "", side, children }: { says: string; action?: string; side?: "top" | "bottom" | "left"; children: ReactElement }) => (
  <Tooltip><TooltipTrigger render={children} /><TooltipContent side={side}>{says}<Keys action={action} /></TooltipContent></Tooltip>
);

const Bar = ({ world, deeds }: { world: World; deeds: Deeds }) => {
  const dream = useView("dream"), large = useView("map") === "large" && "max-wide:hidden";
  return (
    <div className="pointer-events-none absolute bottom-(--foot) left-3.5 flex items-center gap-2 *:pointer-events-auto max-sm:max-w-[calc(100%-166px)] max-sm:flex-wrap-reverse">
      <ToggleGroup aria-label="Which Ottawa" spacing={0} value={[String(dream)]} onValueChange={([v]) => { if (v !== undefined && Number(v) !== dream) world.turn(); }} className="relative grid h-8 grid-cols-2 rounded-lg bg-card p-0.5 shadow-lift before:absolute before:inset-y-0.5 before:left-0.5 before:w-[calc(50%-2px)] before:rounded-[7px] before:bg-primary before:transition-transform before:duration-200 before:ease-sheet data-dream:before:translate-x-full motion-reduce:before:transition-none hover:shadow-raise touch:h-10" data-dream={dream ? "" : undefined}>
        {["Today", "Solarpunk"].map((name, n) => <Tip key={name} says={n ? "Solarpunk Ottawa" : "Ottawa today"} action="swap"><ToggleGroupItem value={String(n)} className="relative h-full rounded-[7px]! bg-transparent! px-2.5! text-xs font-semibold text-muted-foreground hover:text-foreground active:scale-96 aria-pressed:text-primary-foreground">{name}</ToggleGroupItem></Tip>)}
      </ToggleGroup>
      <span className={cn("info flex empty:hidden", large)}><Cue action="swap" className="size-6" /></span>
    </div>
  );
};
const Loading = () => {
  const ready = useView("ready"), broken = useView("broken");
  return (
    <div role="status" className={cn("pointer-events-none! absolute inset-x-0 top-(--horizon) flex -translate-y-[calc(100%+20px)] flex-col items-center gap-2 font-medium text-(--veil-ink) transition-[opacity,visibility] duration-200 ease-sheet", broken ? "" : ready ? "invisible opacity-0" : "delay-6000 starting:opacity-0")}>
      {broken ? <>The city did not load<Button variant="pill" size="sm" onClick={() => location.reload()} className="pointer-events-auto text-foreground touch:h-10">Try again</Button></> : "Loading the city"}
    </div>
  );
};
const Guide = ({ lesson }: { lesson: Lesson }) => {
  const at = useView("step"), dots = useView("dots"), told = useView("told"), { symbol, says } = useView("notice"), busy = [useView("finding"), useView("telling"), useView("map") === "large"].some(Boolean), here = dots.indexOf("0"), panel = useView("sheet") === "world";
  return (
    <div className="pointer-events-none! absolute bottom-(--foot) left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 slim:top-15.5 slim:bottom-auto slim:flex-col-reverse low:top-3.5 low:bottom-auto low:left-3.5 low:translate-x-0 low:flex-col-reverse low:items-start">
      <p role="status" className={cn("flex h-8 items-center gap-2 rounded-lg bg-card pr-3 pl-2.5 font-medium shadow-lift transition-opacity duration-200 ease-sheet", !told && "opacity-0")}>{symbol && <Sf name={symbol} className="size-5" />}{says}</p>
      {at && !busy && (
        <Card role="region" aria-label="Guide" className={cn("pointer-events-auto w-140 flex-row items-center gap-3 py-2 pr-2 pl-4 shadow-lift ring-0 transition-[opacity,translate] duration-200 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0 max-wide:w-[min(340px,calc(100vw-28px))] max-wide:flex-wrap max-wide:gap-y-1 max-wide:pl-3.5 low:w-[min(340px,calc(100vw-310px))]", panel && "slim:hidden")}>
          <div aria-live="polite" className="min-w-0 flex-1 max-wide:basis-full"><Renderer spec={guideSpec} registry={registry} /></div>
          {at !== "end" && <span className="flex gap-1.5 max-wide:flex-1" aria-label={`Step ${here + 1} of ${dots.length}`} role="img">{[...dots].map((d, n) => <i key={n} className={cn("size-1.5 rounded-full transition-colors duration-200", n === here ? "bg-ring" : d === "1" ? "bg-foreground" : "bg-foreground/20")} />)}</span>}
          <span className="flex gap-1 max-wide:ml-auto">
            {at !== "end" && <Button variant="secondary" size="sm" onClick={lesson.skip} className="gap-1.5 text-[13px] touch:h-9 touch:px-3.5">Skip{!panel && <Keys action="close" />}</Button>}
            <Tip says="Stop the guide"><Button variant="ghost" size="icon-sm" aria-label="Stop the guide" onClick={lesson.stop} className="touch:size-9"><Sf name="xmark" className="size-3.5" /></Button></Tip>
          </span>
        </Card>
      )}
    </div>
  );
};
const Where = () => {
  const place = useView("place"), size = useView("map"), named = useView("named");
  return (
    <p data-map={size} className={cn(sized, named && "info", "pointer-events-none! absolute right-3.5 bottom-3.5 mb-2 flex h-auto! translate-y-[calc(-1*var(--h))] justify-end gap-2 px-1 transition-[width,translate] duration-220 ease-sheet motion-reduce:transition-none max-sm:bottom-(--foot)", size === "large" && "hidden")}>
      {named ? <b className="truncate font-semibold">{place}</b> : <Skeleton className="my-0.75 h-3 w-24 bg-white/70 motion-reduce:animate-none" />}
      <span ref={bind("pace")} className="shrink-0 tabular-nums" />
    </p>
  );
};
const MapCard = ({ chart, north }: { chart: MiniMap; north: () => void }) => {
  const size = useView("map"), held = useView("held"), pad = useView("device") === "pad", large = size === "large";
  return (
    <Card role="region" aria-label="Map" data-map={size} onPointerEnter={chart.enter} onPointerLeave={chart.leave} className={cn(sized, "absolute right-3.5 bottom-3.5 z-10 gap-0 rounded-xl bg-[#f4f2ed] py-0 shadow-lift ring-0 transition-[width,height,bottom] duration-220 ease-sheet contain-strict motion-reduce:transition-none max-sm:bottom-(--foot) data-[map=large]:bottom-[calc(var(--foot)+var(--under))]")}>
      <div ref={(e) => { e?.append(chart.element); }} className="contents" />
      {large && pad && <Sf name="plus" className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2" />}
      {large && pad && <Cues actions={["pan", "zoom", "choose", "close"]} className="pointer-events-none absolute bottom-2 left-1/2 flex w-max -translate-x-1/2 gap-4 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium shadow-lift" />}
      {held && (
        <div className="absolute bottom-1.75 left-1.75 flex items-center gap-1">
          <Tip says="Back to me" action="home" side="top"><Button variant="pill" size="corner" aria-label="Back to me" onClick={chart.home} className="text-ring"><Sf name="location.fill" className="size-4" /></Button></Tip>
          <span className="flex rounded-md bg-card px-0.5 py-px empty:hidden"><Cue action="home" /></span>
        </div>
      )}
      <Tip says="Look north" side="left"><Button variant="pill" size="corner" aria-label="Look north" onClick={north} className="absolute top-1.75 left-1.75"><Sf ref={bind("needle")} name="location.north.fill" className="size-3.75 text-[#e5402f]" /></Button></Tip>
      <span className="absolute top-2.25 right-9.5 flex rounded-md bg-card px-0.5 py-px empty:hidden touch:right-12"><Cue action="map" /></span>
      <Tip says={large ? "Make the map small" : "Make the map large"} action="map" side="left"><Button variant="pill" size="corner" aria-label={large ? "Make the map small" : "Make the map large"} aria-expanded={large} onClick={chart.toggle} className="absolute top-1.75 right-1.75"><Sf name={large ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right"} className="size-4.25" /></Button></Tip>
    </Card>
  );
};
const Onward = ({ action, onClick }: { action: string; onClick: () => void }) => {
  const pad = useView("device") === "pad", c = inSheet.find((one) => one.action === action), k = keyOn(useView("family"), c?.gamepad);
  return c ? <Button variant="ghost" size="sm" onClick={onClick} className="gap-1.5 touch:h-10">{c.says}{pad && k && <PadGlyph k={k} />}</Button> : null;
};
const Sheet = ({ deeds }: { deeds: Deeds }) => {
  const popup = useRef<HTMLDivElement>(null), device = useView("device"), family = useView("family"), spec = useMemo(() => makeSpec(device === "touch", family)("sheet"), [device, family]);
  return (
    <Dialog open={useView("sheet") === "help"} onOpenChange={(open) => deeds.sheet(open ? "help" : "none")}>
      <DialogContent ref={popup} initialFocus={popup} className="block max-h-[calc(100dvh-28px)] max-w-[calc(100%-28px)] overflow-auto rounded-2xl px-4.5 pt-3.5 pb-3 sm:max-w-[680px]">
        <DialogTitle className="sr-only">Controls</DialogTitle>
        <Renderer spec={spec} registry={registry} />
        <div className="mt-2.5 flex justify-center gap-2 border-t border-border pt-2"><Onward action="guide" onClick={deeds.lesson.start} />{device === "pad" && <Onward action="world" onClick={() => deeds.sheet("world")} />}</div>
      </DialogContent>
    </Dialog>
  );
};
export const Overlay = ({ world, chart, deeds }: { world: World; chart: MiniMap; deeds: Deeds }) => {
  const sun = useRef<HTMLButtonElement>(null);
  return (
    <JSONUIProvider registry={registry} store={store}>
      <TooltipProvider delay={500}>
        <div
          className="pointer-events-none fixed touch-pan-x touch-pan-y inset-safe text-sm text-foreground select-none *:pointer-events-auto [-webkit-tap-highlight-color:transparent]"
          onClick={(e) => { if (e.detail && document.activeElement instanceof HTMLButtonElement && e.currentTarget.contains(document.activeElement)) document.activeElement.blur(); }}
          onKeyDown={(e) => { if (/^(Space|Enter|Arrow\w+|Equal|Minus)$/.test(e.code)) e.stopPropagation(); }}
        >
          <Renderer spec={statsSpec} registry={registry} />
          <small className="info absolute bottom-2.25 left-3.5 max-w-[calc(100%-246px)] text-[10.5px] leading-tight text-balance max-sm:max-w-[calc(100%-28px)] max-sm:text-[10px]">Heights: NRCan. Air photo: City of Ottawa. Map: © OpenStreetMap, © OpenMapTiles, OpenFreeMap, Overture. Street photos: Mapillary, CC BY-SA</small>
          <Loading />
          <Bar world={world} deeds={deeds} />
          <Guide lesson={deeds.lesson} />
          <Where />
          <MapCard chart={chart} north={deeds.north} />
          <div className="pointer-events-none! absolute top-3.5 right-3.5 z-20 flex items-start gap-2 *:pointer-events-auto">
            <Search world={world} visit={chart.visit} clear={() => deeds.sheet("none")} />
            <Tell />
            <Tip says="World" action="world" side="bottom"><Button ref={sun} variant="pill" size="round" aria-label="World" aria-expanded={useView("sheet") === "world"} onClick={() => deeds.sheet(see("sheet") === "world" ? "none" : "world")}><Sf name="sun.max" /></Button></Tip>
            <span className="info flex self-center empty:hidden"><Cue action="help" className="size-6" /></span>
            <Tip says="Controls" action="help" side="bottom"><Button variant="pill" size="round" aria-label="Controls" onClick={() => deeds.sheet("help")}><Sf name="questionmark" /></Button></Tip>
          </div>
          <Settings button={sun} close={() => deeds.sheet("none")} />
          <Sheet deeds={deeds} />
        </div>
      </TooltipProvider>
    </JSONUIProvider>
  );
};
