import { useState } from "react";
import { Sf } from "../chrome/glyphs";
import { Button } from "../chrome/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../chrome/ui/select";
import type { ItemRow, Place } from "./items-layout";
import { allPlaces, type PlaceUse, usedText } from "./items-used";

export function ItemsPanel({
  rows,
  visit,
  notes = [],
  used = new Map(),
}: {
  rows: ItemRow[];
  visit: (place: Place) => void;
  notes?: readonly string[];
  used?: ReadonlyMap<string, readonly PlaceUse[]>;
}) {
  const [at, setAt] = useState(0),
    [copied, setCopied] = useState(""),
    [where, setWhere] = useState("all"),
    places = allPlaces(used),
    matches = (place: Place) => where === "all" || used.get(place.kind)?.some((one) => one.place === where),
    all = rows.flatMap((row) => row.places).filter(matches),
    item = all[at],
    row = rows.find((group) => group.places.includes(item));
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
      await navigator.clipboard.writeText(item.name);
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
      {item && <p className="text-xs text-muted-foreground">{usedText(used.get(item.kind))}</p>}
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
