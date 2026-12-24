import { JSONUIProvider, Renderer } from "@json-render/react";
import { cn } from "cn";
import { type ReactNode, useRef } from "react";
import type { World } from "../chrome";
import { Cue, Sf } from "./glyphs";
import { type MiniMap, sized } from "./map";
import { registry } from "./parts";
import { Search } from "./search";
import { makeSpec } from "./spec";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { Kbd } from "./ui/kbd";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { bind, store, useView } from "./view";

const finger = matchMedia("(hover: none)").matches, spec = makeSpec(finger), sheetSpec = spec("sheet"), statsSpec = spec("stats");
export interface Deeds { sheet: (open: boolean) => void; north: () => void }
const Tip = ({ says, k, side, children }: { says: string; k?: string; side?: "top" | "bottom" | "left"; children: React.ReactElement }) => (
  <Tooltip><TooltipTrigger render={children} /><TooltipContent side={side}>{says}{k && <Kbd>{k}</Kbd>}</TooltipContent></Tooltip>
);
const Pill = ({ className, children }: { className?: string; children: ReactNode }) => <Card className={cn("pointer-events-none flex-row items-center gap-2 rounded-lg py-0 shadow-lift ring-0", className)}>{children}</Card>;

const Bar = ({ world, deeds }: { world: World; deeds: Deeds }) => {
  const dream = useView("dream"), place = useView("place"), large = useView("map") === "large" && "max-wide:hidden";
  return (
    <div className="pointer-events-none absolute bottom-(--foot) left-3.5 flex items-center gap-2 *:pointer-events-auto max-sm:max-w-[calc(100%-166px)] max-sm:flex-wrap-reverse">
      <ToggleGroup aria-label="Which Ottawa" spacing={0} value={[String(dream)]} onValueChange={([v]) => { if (v !== undefined && Number(v) !== dream) world.turn(); }} className="relative grid h-8 grid-cols-2 rounded-lg bg-card p-0.5 shadow-lift before:absolute before:inset-y-0.5 before:left-0.5 before:w-[calc(50%-2px)] before:rounded-[7px] before:bg-primary before:transition-transform before:duration-200 before:ease-sheet data-dream:before:translate-x-full motion-reduce:before:transition-none touch:h-10" data-dream={dream ? "" : undefined}>
        {["Today", "Solarpunk"].map((name, n) => <ToggleGroupItem key={name} value={String(n)} className="relative h-full rounded-[7px]! bg-transparent! px-2.5! text-xs font-semibold text-muted-foreground hover:text-foreground aria-pressed:text-primary-foreground">{name}</ToggleGroupItem>)}
      </ToggleGroup>
      <Cue action="swap" className={cn("size-6 text-white drop-shadow-[0_0_2px_#000a]", large)} />
      <Tip says="Look north"><Button variant="pill" size="round" aria-label="Look north" onClick={deeds.north} className={cn(large)}><Sf ref={bind("needle")} name="location.north.fill" className="size-4.5 text-[#e5402f]" /></Button></Tip>
      <Pill className={cn("pointer-events-none! h-8 max-w-full px-3 touch:h-10 [&:not(:has(:not(:empty)))]:hidden", large)}><b className="truncate font-semibold">{place}</b><span ref={bind("pace")} className="shrink-0 text-muted-foreground tabular-nums empty:hidden" /></Pill>
    </div>
  );
};
const Hint = () => {
  const on = useView("hint"), pad = useView("source") === "pad", finding = useView("finding"), large = useView("map") === "large";
  if (!on || finding || large) return null;
  return <Pill className="absolute bottom-24 left-1/2 -translate-x-1/2 gap-1.5 px-3.5 py-2 whitespace-nowrap max-sm:bottom-44.5">{pad ? <><Cue action="walk" />Walk<Cue action="look" />Look around</> : `${finger ? "Tap" : "Click"} to go there. Drag to look around.`}</Pill>;
};
const MapCard = ({ chart }: { chart: MiniMap }) => {
  const size = useView("map"), held = useView("held"), pad = useView("source") === "pad", large = size === "large";
  return (
    <Card role="region" aria-label="Map" data-map={size} onPointerEnter={chart.enter} onPointerLeave={chart.leave} className={cn(sized, "absolute right-3.5 bottom-3.5 z-10 gap-0 rounded-xl bg-[#f4f2ed] py-0 shadow-lift ring-0 transition-[width,height,bottom] duration-220 ease-sheet contain-strict motion-reduce:transition-none max-sm:bottom-(--foot) data-[map=large]:bottom-[calc(var(--foot)+var(--under))]")}>
      <div ref={(e) => { e?.append(chart.element); }} className="contents" />
      {large && pad && <Sf name="plus" className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2" />}
      {held && <Button variant="pill" size="xs" onClick={chart.home} className="absolute bottom-2 left-1/2 h-6.5 -translate-x-1/2 rounded-full pr-2.5 pl-2 font-semibold text-ring touch:h-9"><Sf name="location.fill" className="size-3.75" />Back to me</Button>}
      <span className="absolute top-2.25 right-9.5 flex rounded-md bg-card px-0.5 py-px empty:hidden touch:right-12"><Cue action="map" /></span>
      <Tip says={large ? "Make the map small" : "Make the map large"} k="M" side="left"><Button variant="pill" size="corner" aria-label={large ? "Make the map small" : "Make the map large"} aria-expanded={large} onClick={chart.toggle} className="absolute top-1.75 right-1.75"><Sf name={large ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right"} className="size-4.25" /></Button></Tip>
    </Card>
  );
};
const Sheet = ({ deeds }: { deeds: Deeds }) => {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={useView("sheet")} onOpenChange={(open, why) => { if (why.reason === "escape-key") why.cancel(); else deeds.sheet(open); }}>
      <DialogContent ref={popup} initialFocus={popup} className="block max-h-[calc(100dvh-28px)] max-w-[calc(100%-28px)] overflow-auto rounded-2xl px-4.5 pt-3.5 pb-4.5 sm:max-w-[680px]">
        <DialogTitle className="sr-only">Controls</DialogTitle>
        <Renderer spec={sheetSpec} registry={registry} />
      </DialogContent>
    </Dialog>
  );
};
export const Overlay = ({ world, chart, deeds }: { world: World; chart: MiniMap; deeds: Deeds }) => (
  <JSONUIProvider registry={registry} store={store}>
    <TooltipProvider delay={500}>
      <div
        className="pointer-events-none fixed touch-pan-x touch-pan-y inset-safe text-sm text-foreground select-none *:pointer-events-auto [-webkit-tap-highlight-color:transparent]"
        onClick={(e) => { if (e.detail && document.activeElement instanceof HTMLButtonElement && e.currentTarget.contains(document.activeElement)) document.activeElement.blur(); }}
        onKeyDown={(e) => { if (/^(Space|Enter|Arrow\w+|Equal|Minus)$/.test(e.code)) e.stopPropagation(); }}
      >
        <Renderer spec={statsSpec} registry={registry} />
        <small className="pointer-events-none! absolute bottom-2.25 left-3.5 max-w-[calc(100%-246px)] text-[10.5px] leading-tight text-balance text-white [text-shadow:0_0_3px_#000b,0_0_1px_#000] max-sm:max-w-[calc(100%-28px)] max-sm:text-[10px]">Heights: NRCan. Air photo: City of Ottawa. Map: © OpenStreetMap, © OpenMapTiles, OpenFreeMap, Overture. Street photos: Mapillary, CC BY-SA</small>
        <Bar world={world} deeds={deeds} />
        <Hint />
        <MapCard chart={chart} />
        <div className="pointer-events-none! absolute top-3.5 right-3.5 z-20 flex items-start gap-2 *:pointer-events-auto">
          <Search world={world} visit={chart.visit} />
          <Tip says="Controls" k="H" side="bottom"><Button variant="pill" size="round" aria-label="Controls" onClick={() => deeds.sheet(true)}><Sf name="questionmark" /></Button></Tip>
        </div>
        <Sheet deeds={deeds} />
      </div>
    </TooltipProvider>
  </JSONUIProvider>
);
