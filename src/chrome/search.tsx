import { useEffect, useMemo, useRef, useState } from "react";
import type { World } from "../chrome";
import { input } from "../controls";
import { Sf } from "./glyphs";
import { english, find, landmarks, type Place, placesOf, type Plan } from "./places";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList, CommandShortcut } from "./ui/command";
import { Kbd } from "./ui/kbd";
import { show, useView } from "./view";

const metres = new Intl.NumberFormat("en", { style: "unit", unit: "meter" }), kilometres = new Intl.NumberFormat("en", { style: "unit", unit: "kilometer", maximumFractionDigits: 1 });
const distance = (far: number) => far < 995 ? metres.format(Math.round(far / 10) * 10) : kilometres.format(far / 1000);
const id = (p: Place) => `${p.kind} ${p.name}`;
export const Search = ({ world, visit }: { world: World; visit: (plan: Plan, land?: boolean) => void }) => {
  const field = useRef<HTMLInputElement>(null), open = useView("finding"), pad = useView("source") === "pad";
  const [text, setText] = useState(""), [places, setPlaces] = useState<Place[]>([]), [marked, setMarked] = useState("");
  const found = useMemo(() => open ? find(places, text, world.me) : [], [open, places, text, world]);
  const at = found.some((f) => id(f.place) === marked) ? marked : found[0] ? id(found[0].place) : "";
  useEffect(() => input.on("search", () => field.current?.focus()), []);
  const load = async () => { show("finding", true); if (!places.length && world.roads().length) setPlaces(placesOf(world, await landmarks)); };
  const go = (p: Place) => { setText(""); field.current?.blur(); visit(p.plan(), true); };
  return (
    <Command role="search" label="Search streets and places" shouldFilter={false} vimBindings={false} loop value={at} onValueChange={setMarked} className="w-42 shadow-lift transition-[width] duration-200 ease-sheet focus-within:w-72 focus-within:ring-2 focus-within:ring-ring motion-reduce:transition-none max-sm:focus-within:w-[min(18rem,calc(100vw-76px))]">
      <CommandInput ref={field} value={text} onValueChange={(v) => { setText(v); setMarked(""); }} placeholder="Search" enterKeyHint="go" onFocus={load} onBlur={() => show("finding", false)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") { if (text) setText(""); else field.current?.blur(); } }}>
        {!open && !pad && <Kbd className="touch:hidden">/</Kbd>}
      </CommandInput>
      {open && (found.length > 0 || text.trim()) && (
        <CommandList className="max-h-[min(320px,calc(100dvh-120px))]" onPointerDown={(e) => e.preventDefault()}>
          <CommandEmpty>Nothing found</CommandEmpty>
          {found.map(({ place, far }) => (
            <CommandItem key={id(place)} value={id(place)} onSelect={() => go(place)}>
              <Sf name={place.kind === "landmark" ? "building.columns.fill" : "road.lanes"} className="size-4.5 text-muted-foreground group-data-selected/command-item:text-white" />
              <span className="truncate">{english(place.name)}</span>
              <CommandShortcut>{distance(far)}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandList>
      )}
    </Command>
  );
};
