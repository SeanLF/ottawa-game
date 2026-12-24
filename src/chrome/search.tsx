import { cn } from "cn";
import { useEffect, useMemo, useRef, useState } from "react";
import type { World } from "../chrome";
import { input } from "../controls";
import { Board } from "./board";
import { Cue, Keys, Sf } from "./glyphs";
import { homes, type Row } from "./address";
import { english, find, homeOf, landmarks, type Place, placesOf, type Plan } from "./places";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList, CommandShortcut } from "./ui/command";
import { Skeleton } from "./ui/skeleton";
import { see, show, useView } from "./view";

const metres = new Intl.NumberFormat("en", { style: "unit", unit: "meter" }), kilometres = new Intl.NumberFormat("en", { style: "unit", unit: "kilometer", maximumFractionDigits: 1 });
const distance = (far: number) => far < 995 ? metres.format(Math.round(far / 10) * 10) : kilometres.format(far / 1000);
const ICON = { landmark: "building.columns.fill", street: "road.lanes", address: "mappin.and.ellipse" } as const;
const WIDE = [112, 168, 144, 88, 128, 104, 152];
const id = (p: Place) => `${p.kind} ${p.name}`;
export const Search = ({ world, visit, clear }: { world: World; visit: (plan: Plan, land?: boolean) => void; clear: () => void }) => {
  const field = useRef<HTMLInputElement>(null), open = useView("finding"), pad = useView("device") === "pad", typing = open && pad;
  const [text, setText] = useState(""), [places, setPlaces] = useState<Place[]>([]), [marked, setMarked] = useState(""), [rows, setRows] = useState<Row[] | null>(null);
  const found = useMemo(() => open ? [...homes(rows ?? [], text).map((h) => homeOf(world, h)).map((place) => ({ place, far: place.far(world.me) })), ...find(places, text, world.me)] : [], [open, places, rows, text, world]);
  const numbered = /^\s*\d/.test(text);
  useEffect(() => { if (numbered) fetch("/models/addresses.json").then((r) => r.json()).then(setRows, (e) => { console.warn("no addresses", String(e)); setRows([]); }); }, [numbered]);
  const at = found.some((f) => id(f.place) === marked) ? marked : found[0] ? id(found[0].place) : "";
  const leave = () => { show("finding", false); if (see("device") === "pad") setText(""); };
  const load = () => { if (see("sheet") === "world") clear(); show("finding", true); }, roads = useView("roads"), loading = !places.length, waiting = loading || (numbered && !rows);
  useEffect(() => { if (open && roads && loading) landmarks.then((l) => setPlaces(placesOf(world, l)), (e) => console.warn("no places", String(e))); }, [open, roads, loading, world]);
  const go = (p: Place) => { setText(""); field.current?.blur(); visit(p.plan(), true); };
  const write = (change: (t: string) => string) => { setText(change); setMarked(""); };
  const enter = () => { const f = found.find((one) => id(one.place) === at); if (f) go(f.place); };
  const mark = (by: number) => { const n = found.findIndex((f) => id(f.place) === at); if (found.length) setMarked(id(found[(n + by + found.length) % found.length].place)); };
  const press = (name: string) => { if (name === "enter") enter(); else write((t) => name === "erase" ? t.slice(0, -1) : t + (name === "space" ? " " : name)); };
  useEffect(() => {
    input.on("search", () => { if (open) field.current?.blur(); else field.current?.focus(); });
    if (open) for (const name of ["space", "erase", "enter"]) input.on(name, () => press(name));
    input.on("above", () => mark(-1));
    input.on("below", () => mark(1));
  });
  useEffect(() => input.layer("find", open), [open]);
  return (
    <Command role="search" label="Search streets and places" shouldFilter={false} vimBindings={false} loop onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") { if (text) setText(""); else field.current?.blur(); } }} value={at} onValueChange={setMarked} className={cn("w-42 shadow-lift transition-[width,background-color,box-shadow] hover:bg-white hover:shadow-raise duration-200 ease-sheet focus-within:w-72 focus-within:ring-2 focus-within:ring-ring motion-reduce:transition-none max-sm:focus-within:w-[min(18rem,calc(100vw-124px))]", typing && "fixed bottom-[calc(var(--foot)+env(safe-area-inset-bottom))] left-1/2 w-auto! -translate-x-1/2 rounded-2xl bg-popover p-3.5 pt-2 shadow-sheet ring-0! transition-none hover:bg-popover")}>
      <CommandInput ref={field} value={text} onValueChange={(v) => write(() => v)} inputMode={pad ? "none" : undefined} placeholder="Search" enterKeyHint="go" onFocus={load} onBlur={leave}>
        {!open && <Keys action="search" />}
      </CommandInput>
      {open && (typing || loading || found.length > 0 || text.trim()) && (
        <CommandList className={typing ? "-mx-3.5 h-[138px] max-h-[calc(100dvh-340px)] shrink-0 px-3.5" : "max-h-[min(320px,calc(100dvh-120px))]"} onPointerDown={(e) => e.preventDefault()}>
          {waiting && !found.length && WIDE.map((w) => <div key={w} aria-hidden="true" className="flex h-8 items-center gap-2.25 px-2 touch:h-10.5"><Skeleton className="size-4.5 motion-reduce:animate-none" /><Skeleton className="h-3 motion-reduce:animate-none" style={{ width: w }} /><Skeleton className="ml-auto h-3 w-9 motion-reduce:animate-none" /></div>)}
          {text.trim() && !waiting && <CommandEmpty>Nothing found</CommandEmpty>}
          {found.map(({ place, far }) => (
            <CommandItem key={id(place)} value={id(place)} onSelect={() => go(place)}>
              <Sf name={ICON[place.kind]} className="size-4.5 text-muted-foreground group-data-selected/command-item:text-white" />
              <span className="truncate">{english(place.name)}</span>
              <CommandShortcut className="flex items-center gap-1.5">{distance(far)}{typing && id(place) === at && <Cue action="enter" className="size-4.5" />}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandList>
      )}
      {typing && <Board press={press} />}
    </Command>
  );
};
