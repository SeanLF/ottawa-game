import { cityOf } from "../cities/city";
import { local } from "../shell/words.ts";
import { world as city } from "../core/world";
import { cn } from "cn";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { World } from "../page/chrome";
import { input } from "../core/controls";
import { toLngLat, toLocal } from "../core/frame";
import { happen } from "../core/happens.ts";
import { Board } from "./board";
import { pages as menu, seek } from "./entries.ts";
import { Cue, Sf } from "./glyphs";
import { settings } from "./settings";
import { type Found as Place, type Kind, plain } from "./finder.ts";
import { named as feasts, soon, when } from "../events/on.ts";
import { visits } from "../day/wait.ts";
import { finding } from "./finding.ts";
import { away, english, landmarks, type Plan, planOf, rough, spotOn } from "./places";
import { pointOf } from "./point.ts";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "./ui/command";
import { Skeleton } from "./ui/skeleton";
import { say } from "../shell/words.ts";
import { type Link, NAMES, type Tab, TABS } from "./tabs.ts";
import { useSeen } from "./seen.ts";
import { Button } from "./ui/button";
import { see, show, useView } from "./view";

const metres = local((locale) => new Intl.NumberFormat(locale, { style: "unit", unit: "meter" })),
  kilometres = local(
    (locale) => new Intl.NumberFormat(locale, { style: "unit", unit: "kilometer", maximumFractionDigits: 1 }),
  );
const distance = (far: number) =>
  far < 995 ? metres().format(Math.round(far / 10) * 10) : kilometres().format(far / 1000);
const ICON: Record<Kind, string> = {
  area: "building.2.fill",
  landmark: "building.columns.fill",
  mall: "storefront.fill",
  station: "tram.fill",
  sight: "building.columns.fill",
  park: "tree.fill",
  school: "graduationcap.fill",
  place: "mappin.circle.fill",
  shop: "bag.fill",
  food: "fork.knife",
  hotel: "bed.double.fill",
  room: "building.columns.fill",
  street: "road.lanes",
  address: "mappin.and.ellipse",
  feast: "calendar",
};
const HEAD: Partial<Record<Kind, string>> = {
  area: "Areas",
  street: "Streets",
  address: "Addresses",
  feast: "Festivals",
};
/** The months of a festival, or its day. */
const monthly = local((locale) => {
  const long = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long" }),
    exact = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", day: "numeric" }),
    list = new Intl.ListFormat(locale);
  return (name: string): string => {
    const e = feasts.find((one) => one.name === name);
    return e
      ? list.format(
          e.days
            ? e.days.map(([m, d]) => exact.format(Date.UTC(2026, m - 1, d)))
            : e.months.map((m) => long.format(Date.UTC(2026, m - 1, 1))),
        )
      : "";
  };
});
const WIDE = [112, 168, 144, 88, 128, 104, 152];
/** A place, or a page or a setting of the menu. */
interface Found extends Place {
  tab?: Tab;
  at?: string;
  symbol?: string;
}
const id = ({ kind, name, x, y, tab, at }: Found) => (tab ? `menu ${tab} ${at ?? ""}` : `${kind} ${name} ${x} ${y}`);
/** The pages and settings of the menu that fit what he types. */
const pages = (text: string): Found[] =>
  seek([...menu, ...settings()], text)
    .slice(0, 5)
    .map(({ tab, id: at, says, symbol }) => ({ tab, at, symbol, name: says, kind: "place", x: 0, y: 0, far: 0 }));
const headOf = ({ tab, kind }: Found): string => (tab ? "Menu" : (HEAD[kind] ?? "Places"));
const comes = (world: World): Found[][] => {
  const { style, month } = city.get();
  return cityOf(style).events
    ? [
        soon(month).map(
          ({ name, see: [x, y] }): Found => ({ name, kind: "feast", x, y, far: away(world.me, { x, y }) }),
        ),
      ]
    : [];
};
export const Search = ({
  world,
  visit,
  clear,
  page,
}: {
  world: World;
  visit: (plan: Plan, land?: boolean) => void;
  clear: () => void;
  page: (to: Link) => void;
}) => {
  const field = useRef<HTMLInputElement>(null),
    due = useRef(false),
    box = useRef<HTMLDivElement>(null),
    /** His finger is on the list. Safari takes the field away from him before the tap counts, so the list must not go with it; and while he scrolls it needs no keyboard. */ keeps =
      useRef(false),
    open = useView("finding"),
    pad = useView("device") === "pad",
    typing = open && pad;
  const [text, setText] = useState(""),
    [marked, setMarked] = useState(""),
    answer = useSyncExternalStore(finding.on, finding.get);
  const point = useMemo(() => pointOf(text, { toLngLat, toLocal }), [text]),
    ready = !!point || answer?.text === text || pages(text).length > 0,
    near = open && !text.trim() ? comes(world) : [];
  const own = open ? pages(text) : [],
    exact = own.some((f) => [f.name, say(f.name)].some((n) => plain(n) === plain(text)));
  const places: Found[][] =
      !open || point?.outside
        ? []
        : point
          ? [[{ ...point, area: "", kind: "place" as const, far: away(point, world.me) }]]
          : [...near, ...(answer?.groups ?? []).filter((g) => !near.length || g[0].kind !== "feast")],
    groups = (exact ? [own, ...places] : [...places, own]).filter((g) => g.length),
    found: Found[] = groups.flat();
  useEffect(() => {
    if (open && !point)
      finding.ask({ text, x: world.me.x, y: world.me.y, indoors: world.me.indoors !== null, style: city.get().style });
  }, [open, text, world, point]);
  const far = found.some(rough);
  const at = found.some((f) => id(f) === marked) ? marked : found[0] ? id(found[0]) : "";
  useSeen(open);
  const leave = () => {
    if (keeps.current) return;
    due.current = false;
    show("finding", false);
    if (see("device") === "pad") setText("");
  };
  const close = () => {
    keeps.current = false;
    field.current?.blur();
    leave();
  };
  const load = () => {
    keeps.current = false;
    if (see("sheet") === "world") clear();
    show("finding", true);
  };
  const go = (f: Found) => {
    if (f.tab) {
      setText("");
      close();
      page({ tab: f.tab, id: f.at });
      return;
    }
    happen("searched");
    const feast = f.kind === "feast" && feasts.find((e) => e.name === f.name),
      then = feast && when(feast, city.get().month, city.get().hour);
    if (then) visits(then);
    setText("");
    close();
    void landmarks.catch(() => []).then((marks) => visit(point ? spotOn(world, f) : planOf(world, marks, f), true));
  };
  const write = (change: (t: string) => string) => {
    due.current = false;
    setText(change);
    setMarked("");
  };
  const enter = () => {
    const f = found.find((one) => id(one) === at);
    due.current = !ready;
    if (ready && f) go(f);
  };
  useEffect(() => {
    if (ready && due.current) enter();
  });
  const mark = (by: number) => {
    const n = found.findIndex((f) => id(f) === at);
    if (found.length) setMarked(id(found[(n + by + found.length) % found.length]));
  };
  const press = (name: string) => {
    if (name === "enter") enter();
    else write((t) => (name === "erase" ? t.slice(0, -1) : t + (name === "space" ? " " : name)));
  };
  useEffect(() => {
    input.on("search", () => {
      if (open) close();
      else field.current?.focus();
    });
    if (open) for (const name of ["space", "erase", "enter"]) input.on(name, () => press(name));
    input.on("above", () => mark(-1));
    input.on("below", () => mark(1));
  });
  useEffect(() => input.layer("find", open), [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => {
      if (e.pointerType !== "mouse" && !box.current?.contains(e.target as Node)) close();
    };
    addEventListener("pointerdown", away, true);
    return () => removeEventListener("pointerdown", away, true);
  });
  /** The key that opens a search in most apps. In the field itself it closes it, and the menu has a search of its own (`palette.tsx`). */
  useEffect(() => {
    const keys = (e: KeyboardEvent): void => {
      if (
        !(e.metaKey || e.ctrlKey) ||
        e.altKey ||
        e.shiftKey ||
        e.repeat ||
        e.key.toLowerCase() !== "k" ||
        TABS.some((tab) => tab === see("sheet"))
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement === field.current) {
        field.current?.blur();
        return;
      }
      if (see("sheet") === "none") {
        field.current?.focus();
        return;
      }
      clear();
      setTimeout(() => field.current?.focus(), 0);
    };
    addEventListener("keydown", keys, true);
    return () => removeEventListener("keydown", keys, true);
  }, [clear]);
  return (
    <Command
      ref={box}
      role="search"
      label="Search streets and places"
      shouldFilter={false}
      vimBindings={false}
      loop
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          if (text) setText("");
          else close();
        } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          enter();
        }
      }}
      value={at}
      onValueChange={setMarked}
      className={cn(
        "shadow-lift motion-reduce:transition-none",
        !typing && "transition-[width,background-color,box-shadow] duration-200 ease-sheet",
        !open &&
          "w-9 touch:w-10 rounded-full [&_input]:opacity-0 [&_label]:cursor-pointer touch:[&_label]:pl-2.75 hover:bg-hover hover:shadow-raise",
        open && !typing && "w-72 ring-2 ring-ring touch:w-104 touch:bg-popover touch:ring-0 touch:slim:w-(--across)",
        /** The keyboard leaves a third of a phone that lies on its side, so there the search is the whole page. */ open &&
          !typing &&
          "touch:low:fixed touch:low:inset-0 touch:low:z-40 touch:low:h-dvh touch:low:w-screen touch:low:rounded-none touch:low:pr-(--side-r) touch:low:pl-(--side-l) touch:low:shadow-none touch:low:transition-none touch:low:[&_[cmdk-group-items]]:grid touch:low:[&_[cmdk-group-items]]:grid-cols-2 touch:low:[&_[cmdk-item]]:h-9",
        typing &&
          "fixed bottom-[calc(var(--foot)+env(safe-area-inset-bottom))] left-1/2 w-max max-w-[calc(100vw-1.75rem)] -translate-x-1/2 rounded-2xl bg-popover p-3.5 pt-2 shadow-sheet",
      )}
    >
      <CommandInput
        ref={field}
        value={text}
        onValueChange={(v) => write(() => v)}
        inputMode={pad ? "none" : undefined}
        placeholder="Search"
        enterKeyHint="go"
        onFocus={load}
        onBlur={leave}
      >
        {open && !typing && (
          <Button
            variant="ghost"
            aria-label="Close"
            onClick={close}
            className="hidden size-9 shrink-0 rounded-full p-0 touch:grid"
          >
            <Sf name="xmark" className="size-4" />
          </Button>
        )}
      </CommandInput>
      {open && (
        <CommandList
          className={
            typing
              ? cn(
                  "-mx-3.5 max-h-[calc(100dvh-4*var(--key)-12rem)] shrink-0 px-3.5",
                  far ? "h-[8.5625rem]" : "h-[10.625rem]",
                )
              : "max-h-[min(20rem,calc(var(--seen,100dvh)-7.5rem))] touch:max-h-[calc(var(--seen,100dvh)-5rem)] touch:low:max-h-[calc(var(--seen,100dvh)-2.75rem)] touch:low:py-0"
          }
          onPointerDown={(e) => {
            if (e.pointerType === "mouse") e.preventDefault();
            else keeps.current = true;
          }}
          onPointerCancel={() => {
            field.current?.blur();
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {!ready &&
            !found.length &&
            WIDE.map((w) => (
              <div key={w} aria-hidden="true" className="flex h-8 items-center gap-2.25 px-2 touch:h-10.5">
                <Skeleton className="size-4.5 motion-reduce:animate-none" />
                <Skeleton className="h-3 motion-reduce:animate-none" style={{ width: w }} />
                <Skeleton className="ml-auto h-3 w-9 motion-reduce:animate-none" />
              </div>
            ))}
          {ready && (
            <CommandEmpty>
              {point
                ? "That place is outside the map"
                : answer?.failed
                  ? "The search does not answer right now."
                  : "Nothing found"}
            </CommandEmpty>
          )}
          {groups.map((list) => (
            <CommandGroup key={headOf(list[0])} heading={text.trim() ? headOf(list[0]) : undefined}>
              {list.map((f) => (
                <CommandItem key={id(f)} value={id(f)} onSelect={() => go(f)}>
                  <Sf
                    name={f.tab ? (f.symbol ?? NAMES[f.tab].symbol) : ICON[f.kind]}
                    className="size-4.5 shrink-0 text-muted-foreground"
                  />
                  <span className="truncate">
                    {english(f.name)}
                    {(f.area || f.kind === "feast") && (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        {f.kind === "feast" ? monthly()(f.name) : f.area}
                      </span>
                    )}
                  </span>
                  <CommandShortcut className="flex shrink-0 items-center gap-1.5">
                    {!f.tab && distance(f.far)}
                    {typing && id(f) === at && <Cue action="enter" className="size-4.5" />}
                  </CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      )}
      {open && far && (
        <p
          className={cn(
            "border-t border-border py-2 text-xs text-muted-foreground touch:low:hidden",
            typing ? "px-2" : "px-3",
          )}
        >
          Still rough beyond 3 km from the centre.
        </p>
      )}
      {typing && <Board press={press} more={[{ action: "enter" }, { action: "close" }]} />}
    </Command>
  );
};
