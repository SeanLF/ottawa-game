import { useEffect, useState } from "react";
import { world } from "../../base/core/world.ts";
import { Sf } from "../chrome/glyphs.tsx";
import { Button } from "../chrome/ui/button.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../chrome/ui/select.tsx";
import type { ItemRow, Place } from "./items-layout.ts";
import { surfaceInfo } from "./items-surfaces-info.ts";
import { allPlaces, type PlaceUse, usedText } from "./items-used.ts";

const SurfaceLine = ({ item }: { item: { id: string; group?: string } }) => {
  const info = surfaceInfo(item);
  if (!info) return null;
  const first = info.says ?? (info.used !== undefined ? `Used by ${info.used} ${info.what ?? "materials"}` : ""),
    line = [first, info.kb !== undefined ? `${info.kb} kB` : "", info.source ?? "", info.licence ?? "", info.note ?? ""]
      .filter(Boolean)
      .join(" · ");
  return line ? <p className="text-xs text-muted-foreground">{line}</p> : null;
};

export function ItemsPanel({
  rows,
  visit,
  notes = [],
  used = new Map(),
  selectedId,
}: {
  rows: ItemRow[];
  visit: (place: Place) => void;
  notes?: readonly string[];
  used?: ReadonlyMap<string, readonly PlaceUse[]>;
  selectedId?: string;
}) {
  const [at, setAt] = useState(0),
    [copied, setCopied] = useState(""),
    [where, setWhere] = useState("all"),
    [unused, setUnused] = useState(false),
    places = allPlaces(used),
    matches = (place: Place) =>
      (where === "all" || used.get(place.kind)?.some((one) => one.place === where)) &&
      (!unused || (surfaceInfo(place) ? surfaceInfo(place)?.used === 0 : !used.get(place.kind)?.length)),
    all = rows.flatMap((row) => row.places).filter(matches),
    item = all[at],
    row = rows.find((group) => group.places.includes(item));
  useEffect(() => {
    if (!selectedId) return;
    const k = all.findIndex((place) => place.id === selectedId);
    if (k >= 0) setAt(k);
  }, [selectedId]);
  const choose = (place: Place | undefined) => {
    if (!place) return;
    setAt(all.indexOf(place));
    setCopied("");
    visit(place);
  };
  const chooseWhere = (picked: string | null) => {
    if (!picked) return;
    setWhere(picked);
    const first = rows
      .flatMap((group) => group.places)
      .find((place) => picked === "all" || used.get(place.kind)?.some((one) => one.place === picked));
    setAt(0);
    if (first) visit(first);
  };
  const copy = async () => {
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.id);
      setCopied("Copied");
    } catch {
      setCopied("Copy unavailable");
    }
  };
  return (
    <aside
      aria-label="Item gallery"
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow") || e.key === " " || e.key === "Enter") e.stopPropagation();
      }}
      className="fixed top-18 right-4 z-30 grid w-64 max-w-[calc(100vw-2rem)] gap-2 rounded-xl bg-card p-3 text-sm text-card-foreground shadow-sheet"
    >
      <Select
        value={row?.name ?? ""}
        onValueChange={(name) => choose(rows.find((group) => group.name === name)?.places[0])}
      >
        <SelectTrigger aria-label="Group">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {rows.map(({ name }) => (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={where} onValueChange={chooseWhere}>
        <SelectTrigger aria-label="Place">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All places</SelectItem>
          {places.map((name) => (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={item?.id ?? ""} onValueChange={(id) => choose(all.find((place) => place.id === id))}>
        <SelectTrigger aria-label="Item">
          <SelectValue>{item?.name}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {row?.places.filter(matches).map(({ id, name }) => (
            <SelectItem key={id} value={id}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {item && <p className="text-xs font-medium">{`${row?.name ?? ""} · ${item.name}`}</p>}
      {item && !surfaceInfo(item) && <p className="text-xs text-muted-foreground">{usedText(used.get(item.kind))}</p>}
      {item && <SurfaceLine item={item} />}
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={unused} onChange={(e) => setUnused(e.target.checked)} />
        Used by nobody
      </label>
      <div className="flex flex-wrap gap-1">
        <Button variant="outline" size="sm" onClick={() => world.set({ month: 7, hour: 13, weather: "clear" })}>
          Dry
        </Button>
        <Button variant="outline" size="sm" onClick={() => world.set({ month: 10, hour: 13, weather: "rain" })}>
          Wet
        </Button>
        <Button variant="outline" size="sm" onClick={() => world.set({ month: 1, hour: 13, weather: "snow" })}>
          Snow
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => world.set({ hour: world.get().hour > 18 || world.get().hour < 6 ? 13 : 23 })}
        >
          Night
        </Button>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous item"
          disabled={at === 0}
          onClick={() => choose(all[at - 1])}
        >
          <Sf name="chevron.right" className="rotate-180" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next item"
          disabled={at === all.length - 1}
          onClick={() => choose(all[at + 1])}
        >
          <Sf name="chevron.right" />
        </Button>
        <Button variant="outline" className="ml-auto" onClick={copy}>
          Copy name
        </Button>
        <span className="sr-only" role="status">
          {copied}
        </span>
      </div>
      {notes.length > 0 && (
        <details className="text-xs text-muted-foreground">
          <summary>{`${notes.length} not drawn`}</summary>
          <ul className="max-h-40 overflow-y-auto">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </details>
      )}
    </aside>
  );
}
