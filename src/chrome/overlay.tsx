import { JSONUIProvider, Renderer } from "@json-render/react";
import { cn } from "cn";
import { type ReactElement, useRef } from "react";
import type { World } from "../chrome";
import { layered } from "../controls";
import { Cue, isPadKey, Keys, PadGlyph, Sf } from "./glyphs";
import { type MiniMap, sized } from "./map";
import { registry } from "./parts";
import { Search } from "./search";
import { Settings } from "./settings";
import { makeSpec } from "./spec";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { bind, see, type SheetName, store, useView } from "./view";

const desk = makeSpec(false), hand = makeSpec(true), sheets = { mouse: desk("sheet"), pad: desk("sheet"), touch: hand("sheet") }, statsSpec = desk("stats"), onward = layered("sheet").find((c) => c.action === "world");
export interface Deeds { sheet: (name: SheetName) => void; north: () => void }
const Tip = ({ says, action = "", side, children }: { says: string; action?: string; side?: "top" | "bottom" | "left"; children: ReactElement }) => (
  <Tooltip><TooltipTrigger render={children} /><TooltipContent side={side}>{says}<Keys action={action} /></TooltipContent></Tooltip>
);

const Bar = ({ world, deeds }: { world: World; deeds: Deeds }) => {
  const dream = useView("dream"), place = useView("place"), large = useView("map") === "large" && "max-wide:hidden";
  return (
    <div className="pointer-events-none absolute bottom-(--foot) left-3.5 flex items-center gap-2 *:pointer-events-auto max-sm:max-w-[calc(100%-166px)] max-sm:flex-wrap-reverse">
      <ToggleGroup aria-label="Which Ottawa" spacing={0} value={[String(dream)]} onValueChange={([v]) => { if (v !== undefined && Number(v) !== dream) world.turn(); }} className="relative grid h-8 grid-cols-2 rounded-lg bg-card p-0.5 shadow-lift before:absolute before:inset-y-0.5 before:left-0.5 before:w-[calc(50%-2px)] before:rounded-[7px] before:bg-primary before:transition-transform before:duration-200 before:ease-sheet data-dream:before:translate-x-full motion-reduce:before:transition-none hover:shadow-raise touch:h-10" data-dream={dream ? "" : undefined}>
        {["Today", "Solarpunk"].map((name, n) => <Tip key={name} says={n ? "Solarpunk Ottawa" : "Ottawa today"} action="swap"><ToggleGroupItem value={String(n)} className="relative h-full rounded-[7px]! bg-transparent! px-2.5! text-xs font-semibold text-muted-foreground hover:text-foreground active:scale-96 aria-pressed:text-primary-foreground">{name}</ToggleGroupItem></Tip>)}
      </ToggleGroup>
      <span className={cn("info flex empty:hidden", large)}><Cue action="swap" className="size-6" /></span>
      <Tip says="Look north"><Button variant="pill" size="round" aria-label="Look north" onClick={deeds.north} className={cn(large)}><Sf ref={bind("needle")} name="location.north.fill" className="size-4.5 text-[#e5402f]" /></Button></Tip>
      <p className={cn("info flex max-w-full gap-2 pl-1", large)}><b className="truncate font-semibold">{place}</b><span ref={bind("pace")} className="shrink-0 tabular-nums" /></p>
    </div>
  );
};
const Hint = () => {
  const on = useView("hint"), device = useView("device"), finding = useView("finding"), large = useView("map") === "large";
  if (!on || finding || large) return null;
  return <p className="info absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-1.5 font-medium whitespace-nowrap max-sm:bottom-44.5">{device === "pad" ? <><Cue action="walk" />Walk<Cue action="look" className="ml-2" />Look around</> : `${device === "touch" ? "Tap" : "Click"} to go there. Drag to look around.`}</p>;
};
const MapCard = ({ chart }: { chart: MiniMap }) => {
  const size = useView("map"), held = useView("held"), pad = useView("device") === "pad", large = size === "large";
  return (
    <Card role="region" aria-label="Map" data-map={size} onPointerEnter={chart.enter} onPointerLeave={chart.leave} className={cn(sized, "absolute right-3.5 bottom-3.5 z-10 gap-0 rounded-xl bg-[#f4f2ed] py-0 shadow-lift ring-0 transition-[width,height,bottom] duration-220 ease-sheet contain-strict motion-reduce:transition-none max-sm:bottom-(--foot) data-[map=large]:bottom-[calc(var(--foot)+var(--under))]")}>
      <div ref={(e) => { e?.append(chart.element); }} className="contents" />
      {large && pad && <Sf name="plus" className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2" />}
      {held && <Tip says="Move the map back to you" action="home"><Button variant="pill" size="xs" onClick={chart.home} className="absolute bottom-2 left-1/2 h-6.5 -translate-x-1/2 rounded-full pr-2.5 pl-2 font-semibold text-ring touch:h-9"><Sf name="location.fill" className="size-3.75" />Back to me<Cue action="home" className="size-4.5" /></Button></Tip>}
      <span className="absolute top-2.25 right-9.5 flex rounded-md bg-card px-0.5 py-px empty:hidden touch:right-12"><Cue action="map" /></span>
      <Tip says={large ? "Make the map small" : "Make the map large"} action="map" side="left"><Button variant="pill" size="corner" aria-label={large ? "Make the map small" : "Make the map large"} aria-expanded={large} onClick={chart.toggle} className="absolute top-1.75 right-1.75"><Sf name={large ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right"} className="size-4.25" /></Button></Tip>
    </Card>
  );
};
const Sheet = ({ deeds }: { deeds: Deeds }) => {
  const popup = useRef<HTMLDivElement>(null), device = useView("device"), key = onward?.gamepad[0];
  return (
    <Dialog open={useView("sheet") === "help"} onOpenChange={(open) => deeds.sheet(open ? "help" : "none")}>
      <DialogContent ref={popup} initialFocus={popup} className="block max-h-[calc(100dvh-28px)] max-w-[calc(100%-28px)] overflow-auto rounded-2xl px-4.5 pt-3.5 pb-4.5 sm:max-w-[680px]">
        <DialogTitle className="sr-only">Controls</DialogTitle>
        <Renderer spec={sheets[device]} registry={registry} />
        {onward && device === "pad" && key && isPadKey(key) && <Button variant="ghost" size="sm" onClick={() => deeds.sheet("world")} className="absolute top-3.5 left-3.5 gap-1.5 max-sm:static max-sm:mx-auto max-sm:mt-3 max-sm:flex"><PadGlyph k={key} />{onward.says}</Button>}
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
          <Hint />
          <MapCard chart={chart} />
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
