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
import { Settings } from "./settings";
import { makeSpec } from "./spec";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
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
const Guide = ({ lesson }: { lesson: Lesson }) => {
  const at = useView("step"), dots = useView("dots"), told = useView("told"), { symbol, says } = useView("notice"), busy = [useView("finding"), useView("map") === "large"].some(Boolean), here = dots.indexOf("0"), panel = useView("sheet") === "world";
  return (
    <div className="pointer-events-none! absolute bottom-22 left-1/2 flex w-max max-w-[calc(100%-28px)] -translate-x-1/2 flex-col items-center gap-1.5 max-sm:bottom-44">
      <p role="status" className={cn("info flex items-center gap-1.5 font-semibold transition-opacity duration-200 ease-sheet", !told && "opacity-0")}>{symbol && <Sf name={symbol} className="size-5.5" />}{says}</p>
      {at && !busy && (
        <>
          <div className="info" aria-live="polite"><Renderer spec={guideSpec} registry={registry} /></div>
          {at !== "end" && (
            <div className="flex items-center gap-2">
              <span className="info flex gap-1.5" aria-label={`Step ${here + 1} of ${dots.length}`} role="img">{[...dots].map((d, n) => <i key={n} className={cn("size-1.5 rounded-full bg-white transition-opacity duration-200", d === "0" && n !== here && "opacity-40", n === here && "ring-2 ring-white/60")} />)}</span>
              <Button variant="pill" size="xs" onClick={lesson.skip} className="pointer-events-auto h-7 gap-1.5 rounded-full px-3 font-semibold touch:h-9">Skip{!panel && <Keys action="close" />}</Button>
              <Tip says="Stop the guide"><Button variant="pill" size="round" aria-label="Stop the guide" onClick={lesson.stop} className="pointer-events-auto size-7 touch:size-9"><Sf name="xmark" className="size-3.5" /></Button></Tip>
            </div>
          )}
        </>
      )}
    </div>
  );
};
const Where = () => {
  const place = useView("place"), size = useView("map");
  return (
    <p data-map={size} className={cn(sized, "info pointer-events-none! absolute right-3.5 bottom-3.5 mb-2 flex h-auto! translate-y-[calc(-1*var(--h))] justify-end gap-2 px-1 transition-[width,translate] duration-220 ease-sheet motion-reduce:transition-none max-sm:bottom-(--foot)", size === "large" && "hidden")}><b className="truncate font-semibold">{place}</b><span ref={bind("pace")} className="shrink-0 tabular-nums" /></p>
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
          <Bar world={world} deeds={deeds} />
          <Guide lesson={deeds.lesson} />
          <Where />
          <MapCard chart={chart} north={deeds.north} />
          <div className="pointer-events-none! absolute top-3.5 right-3.5 z-20 flex items-start gap-2 *:pointer-events-auto">
            <Search world={world} visit={chart.visit} clear={() => deeds.sheet("none")} />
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
