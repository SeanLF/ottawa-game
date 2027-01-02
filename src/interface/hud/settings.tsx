import type { Spec, StateStore } from "@json-render/core";
import { createStoreAdapter } from "@json-render/core/store-utils";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { z } from "zod";
import { cityOf, LISTED, LISTING, pick, SOLAR, TODAY } from "../../base/city-styles/city.ts";
import { STYLES } from "../../base/contracts/city.ts";
import { type Ease, shape as easing } from "../../base/contracts/ease.ts";
import { ease } from "../../base/core/accessibility-settings.ts";
import { cheat } from "../../base/core/cheat-code.ts";
import { input } from "../../base/core/controls.ts";
import { see, show } from "../../base/core/ui-store.ts";
import weathers from "../../base/core/weathers.json" with { type: "json" };
import { world as record, type State, shape } from "../../base/core/world-settings.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import { sunAt } from "../../place/nature/sky/sun-light.ts";
import { register } from "../../play/games/game-table.ts";
import { owned, rows } from "../../play/player/move.ts";
import { waiting as unmet } from "../../play/rides/surface-needs.ts";
import { all, known } from "../command-wheel/slots.ts";
import lines from "./about.json" with { type: "json" };
import { catalog } from "./catalog.ts";
import { aim, apart, change, type Field, fieldsOf, groupsOf, rowsOf, type Waits } from "./fields.ts";
import { wayOf } from "./focus-navigation.ts";
import { push, rest, type Way } from "./gamepad-keyboard-layout.ts";
import type { Entry } from "./menu-search.ts";
import { NAMES } from "./tabs.ts";
import { Popover, PopoverContent } from "./ui/popover.tsx";
import { registry } from "./ui-registry.tsx";
import { useFrame, useView } from "./view.ts";

const about: Record<string, string> = {
  ...lines,
  ...Object.fromEntries(LISTING.map(({ id, line }) => [`/style/${id}`, line])),
};
const words = {
    "/style": "Ottawa",
    ...Object.fromEntries(LISTING.map(({ id, says }) => [`/style/${id}`, says])),
    "/hour": "Time",
    "/weather/usual": "Usual",
    ...Object.fromEntries(weathers.map(({ id, name }) => [`/weather/${id}`, name])),
    "/camera": "View",
    "/ride": "Travel",
    "/mounties": "Mounties",
    "/crime": "Crime mode",
    "/vibration": "Controller vibration",
    ...Object.fromEntries(Object.entries(rows).map(([id, { label }]) => [`/ride/${id}`, label])),
    "/game/none": "Off",
    ...Object.fromEntries(Object.entries(register).map(([id, { says }]) => [`/game/${id}`, says])),
  },
  schema = z.toJSONSchema(shape, { io: "input" });
const eased = {
  "/detail": "Detail",
  "/detail/automatic": "Automatic",
  "/detail/low": "Low",
  "/detail/medium": "Medium",
  "/detail/high": "High",
  "/tongue": "Language",
  "/tongue/en": "English",
  "/tongue/fr": "Français",
  "/mute": "Mute all sound",
  "/loud": "Volume",
  "/music": "Music",
  "/voices": "Voices",
  "/colours": "Colour vision",
  "/colours/protan": "Weak red",
  "/colours/deutan": "Weak green",
  "/colours/tritan": "Weak blue",
  "/status": "Health, money, weapon",
  "/chart": "Map",
  "/radio": "Song",
  "/stats": "Statistics",
  "/stats/off": "Off",
  "/stats/small": "Frame rate",
  "/stats/large": "Everything",
  ...Object.fromEntries(
    ["/status", "/chart", "/radio"].flatMap((p) => [
      [`${p}/needed`, "When needed"],
      [`${p}/always`, "Always"],
      [`${p}/never`, "Never"],
    ]),
  ),
};
const menus = ["/ride", "/game"],
  long = ["/weather"],
  shares = ["/size", "/loud", "/music", "/voices"],
  starts = ["/now", "/layers", "/camera", "/vibration"],
  bare = ["/style"],
  symbols: Record<string, string> = { transit: "tram.fill", cars: "car.fill", bikes: "bicycle", people: "figure.walk" };
const winter = Object.entries<{ label: string; needs?: readonly string[] }>(rows)
  .filter(([, { needs }]) => needs?.join() === "snow")
  .map(([id]) => id);
const waits = (): Waits => ({
    ...unmet(rows, skies().snow),
    ...Object.fromEntries(
      [...all.values()].flatMap((s) =>
        s.set?.ride && !cheat.on && !known(s, record.get().style) ? [[s.set.ride, "Another city"]] : [],
      ),
    ),
  }),
  waiting = (f: Field): Waits => (f.path === "/ride" ? waits() : {});
const control = (f: Field, wide: boolean) => {
  const bound = { $bindState: f.path };
  if (f.kind === "choice" && (long.includes(f.path) || (!wide && menus.includes(f.path))))
    return {
      type: "Menu",
      props: {
        label: f.says,
        items: f.options.filter((o) => f.path !== "/ride" || owned(o.value)),
        value: bound,
        waits:
          f.path === "/ride"
            ? {
                $computed: "waits",
                args: { month: { $state: "/month" }, now: { $state: "/now" }, style: { $state: "/style" } },
              }
            : null,
        apart: f.path === "/ride" ? winter : [],
      },
    };
  if (f.kind === "choice") return { type: "ToggleGroup", props: { items: f.options, type: "single", value: bound } };
  if (f.kind === "toggle")
    return { type: "Switch", props: { label: f.says, name: f.path, checked: bound, checks: null, validateOn: null } };
  if (f.kind === "one") throw new Error(`${f.path} is a picture, not a control`);
  return {
    type: "Slider",
    props: {
      label: f.says,
      min: f.low,
      max: f.high,
      step: f.step,
      value: bound,
      day: f.path === "/hour" ? { $computed: "daylight", args: { month: { $state: "/month" } } } : null,
      months: f.path === "/month",
      disabled: null,
      percent: shares.includes(f.path),
    },
  };
};
interface Page {
  rows: Field[][];
  spec: Spec;
}
const titles: Record<string, string> = {
  "/now": "Time and weather",
  "/layers": "On the streets",
  "/camera": "Play",
  "/size": "Text and buttons",
  "/mute": "Sound",
  "/contrast": "Contrast and colours",
  "/status": "On the screen",
};
const said: Partial<Record<State["style"], Record<string, string>>> = {
  old: { "/layers/today/transit": "Trams", "/layers/today/cars": "Carts", "/layers/today/bikes": "Bicycles" },
  solarpunk: { "/layers/solarpunk/transit": "Trams and trains" },
};
const pageOf = (fields: Field[], wide = false, pictures: Record<string, string> = symbols): Page => {
  const rows = rowsOf(fields).map((row) => (wide && row[0].path === "/style" ? apart(row[0]) : row)),
    groups = groupsOf(rows, wide ? Object.keys(titles) : starts),
    under = (row: Field[], path: string) => row[0].path.startsWith(`${path}/`),
    pills = (row: Field[]) => under(row, "/layers"),
    many = (row: Field[]) => pills(row) || under(row, "/style");
  const name = (row: Field[]) => (many(row) ? `all ${row[0].path}` : row[0].path),
    title = (group: Field[][]) =>
      wide
        ? (Object.entries(titles).find(([path]) => group[0][0].path === path || under(group[0], path))?.[1] ?? null)
        : null;
  const one = (f: Field): Spec["elements"][string] =>
    f.kind === "one"
      ? {
          type: "Scene",
          props: { says: f.says, path: f.path, picture: f.value, is: f.value },
          children: [],
        }
      : {
          type: "Pill",
          props: {
            says: f.says,
            path: f.path,
            symbol: pictures[f.path.slice(f.path.lastIndexOf("/") + 1)],
            checked: { $bindState: f.path },
          },
          children: [],
        };
  const spec: Spec = {
    root: "fields",
    elements: {
      fields: {
        type: "Stack",
        props: { direction: "vertical", gap: "none", align: "stretch", justify: null, className: null },
        children: groups.map((_, n) => `group ${n}`),
      },
      ...Object.fromEntries(
        groups.map((group, n) => [
          `group ${n}`,
          { type: "Group", props: { says: title(group) }, children: group.map(name) },
        ]),
      ),
      ...Object.fromEntries(
        rows.filter(many).flatMap((row) => [
          [
            name(row),
            {
              type: pills(row) ? "Pills" : "Scenes",
              props: pills(row)
                ? { says: "Show" }
                : { says: "Ottawa", of: row[0].kind === "one" ? { $bindState: row[0].of } : null },
              children: row.map((f) => f.path),
            },
          ],
          ...row.map((f) => [f.path, one(f)]),
        ]),
      ),
      ...Object.fromEntries(
        rows
          .filter((row) => !many(row))
          .flat()
          .flatMap((f) => [
            [
              f.path,
              {
                type: "Field",
                props: { says: f.says, path: f.path, bare: bare.includes(f.path) },
                children: [`${f.path} control`, ...(f.path === "/now" ? ["weather"] : [])],
              },
            ],
            [`${f.path} control`, { ...control(f, wide), children: [] }],
          ]),
      ),
      weather: { type: "Weather", props: {}, children: [] },
    },
  };
  const told = catalog.validate(spec);
  if (!told.success) throw new Error(`the settings do not fit the catalog: ${told.error?.message ?? "unknown"}`);
  return { rows, spec };
};
const offered = (f: Field): Field =>
  f.kind === "choice" && f.path === "/style"
    ? { ...f, options: f.options.filter((o) => (LISTED as string[]).includes(o.value)) }
    : f;
const panel = (style: State["style"], wide = false) =>
  pageOf(
    fieldsOf(schema, { ...words, ...pick(said, style) }, [
      `/layers/${cityOf(style).streets === SOLAR ? TODAY : SOLAR}`,
      "/fly",
      "/who",
      ...(wide ? ["/ride"] : []),
    ]).map(offered),
    wide,
    cityOf(style).engines ? symbols : { ...symbols, cars: "figure.equestrian.sports" },
  );
const each = (wide = false) =>
    Object.fromEntries(STYLES.map((s) => [s, panel(s, wide)])) as Record<State["style"], ReturnType<typeof panel>>,
  narrow = each(),
  broad = each(true),
  comfort = pageOf(fieldsOf(z.toJSONSchema(easing, { io: "input" }), eased), true);
const functions = {
  daylight: ({ month }: Record<string, unknown>) => {
    const up = Array.from({ length: 97 }, (_, k) => k / 4).filter((h) => sunAt(Number(month), h).altitude > 0);
    return [up[0] ?? 0, up[up.length - 1] ?? 0];
  },
  waits,
};
const written = (next: State): Partial<State> => {
  const now = record.get();
  return Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== now[k as keyof State]));
};
const store = createStoreAdapter({
  getSnapshot: record.get,
  setSnapshot: (next) => record.set(written(next as State)),
  subscribe: record.on,
});
const comforts = createStoreAdapter({
  getSnapshot: ease.get,
  setSnapshot: (next) => ease.set(next as Ease),
  subscribe: ease.on,
});

const byKeys = () => document.documentElement.dataset.by === "keys";
const hold = (all: Element | null, again = false): void => {
  const here = all?.querySelector("[data-here]");
  if (!here || (!again && here.contains(document.activeElement))) return;
  (
    here.querySelector<HTMLElement>("[aria-pressed=true]") ??
    here.querySelector<HTMLElement>("button, input, [role=switch], [role=combobox]")
  )?.focus({ preventScroll: true });
  here.scrollIntoView({ block: "nearest" });
};
const useGlides = (ring: RefObject<HTMLElement | null>, row: unknown): void => {
  const was = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const e = ring.current;
    if (!e?.offsetParent) {
      was.current = null;
      return;
    }
    const to = { x: e.offsetLeft, y: e.offsetTop },
      from = was.current,
      late = new DOMMatrix(getComputedStyle(e).transform);
    was.current = to;
    if (from && (from.x !== to.x || from.y !== to.y) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const a of e.getAnimations()) a.cancel();
      e.animate(
        [{ transform: `translate(${from.x + late.e - to.x}px, ${from.y + late.f - to.y}px)` }, { transform: "none" }],
        { duration: 110, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }
  }, [ring, row]);
};
const Rows = ({ page: { rows, spec }, store, wide = false }: { page: Page; store: StateStore; wide?: boolean }) => {
  const held = useRef(rest),
    box = useRef<HTMLDivElement>(null),
    ring = useRef<HTMLElement>(null),
    row = useView("row");
  const go = useCallback(
    (way: Way) => {
      const at = rows.find((r) => r.some((f) => f.path === see("row"))) ?? rows[0];
      if (way[1] || at.length > 1) {
        show("row", aim(rows, see("row"), way));
        return;
      }
      store.set(at[0].path, change(at[0], store.get(at[0].path), way[0] > 0 ? 1 : -1, waiting(at[0])));
      requestAnimationFrame(() => {
        if (byKeys()) hold(box.current, true);
      });
    },
    [rows, store],
  );
  useEffect(() => {
    const all = rows.flat(),
      known = all.some((f) => f.path === see("row")),
      chosen = rows[0].find((f) => f.kind === "one" && store.get(f.of) === f.value);
    if (!known) show("row", (chosen ?? all[0]).path);
    input.on("pick", () => {
      const f = rows.flat().find((one) => one.path === see("row"));
      if (f?.kind === "toggle") store.set(f.path, !store.get(f.path));
      if (f?.kind === "one") store.set(f.of, f.value);
    });
  }, [rows, store]);
  useEffect(() => {
    if (row && byKeys()) hold(box.current);
  }, [row]);
  useGlides(ring, row);
  useFrame((dt) => {
    const [next, way] = push(held.current, input.stick("adjust"), dt);
    held.current = next;
    if (way) go(way);
  });
  return (
    <div
      ref={box}
      data-wide={wide || undefined}
      className="group/rows aims"
      onKeyDownCapture={(e) => {
        const way = wayOf(e.nativeEvent, wide);
        if (!way || !e.currentTarget.contains(e.target as Node)) return;
        e.preventDefault();
        e.stopPropagation();
        go(way);
      }}
    >
      <i ref={ring} aria-hidden className="glide halo ringed" />
      <JSONUIProvider registry={registry} store={store} functions={functions}>
        <Renderer spec={spec} registry={registry} />
      </JSONUIProvider>
    </div>
  );
};
export const WorldRows = ({ wide = false }: { wide?: boolean }) => (
  <Rows
    page={(wide ? broad : narrow)[useSyncExternalStore(record.on, () => record.get().style)]}
    store={store}
    wide={wide}
  />
);
export const EaseRows = () => <Rows page={comfort} store={comforts} wide />;
const names = new Map(
  [broad.today, broad.solarpunk, comfort].flatMap(({ rows }) => rows.flat().map((f) => [f.path, f.says] as const)),
);
export const settings = (): Entry[] => {
  const { style } = record.get(),
    of = (tab: "city" | "ease", { rows }: Page): Entry[] =>
      rows.flat().map((f) => ({
        tab,
        id: f.path,
        says: pick(said, style)?.[f.path] ?? f.says,
        symbol: NAMES[tab].symbol,
        also: [...("options" in f ? f.options.map((o) => o.label) : []), aboutRow(f.path).line],
      }));
  return [...of("city", broad[style]), ...of("ease", comfort)];
};
export const aboutRow = (path: string): { says: string; line: string; last: string } => {
  const last = path.slice(path.lastIndexOf("/")),
    all: Record<string, string> = about;
  const here = `/${record.get().style}${last}`;
  return {
    says: said[record.get().style]?.[path] ?? names.get(path) ?? "",
    line: all[path] ?? all[here] ?? all[last] ?? "",
    last: last.slice(1),
  };
};
export const Settings = ({ button, close }: { button: RefObject<HTMLButtonElement | null>; close: () => void }) => (
  <Popover
    modal
    open={useView("sheet") === "world"}
    onOpenChange={(open) => {
      if (!open) close();
    }}
  >
    <PopoverContent
      anchor={button}
      align="end"
      sideOffset={8}
      initialFocus={false}
      aria-label="World"
      className="max-h-[calc(var(--available-height)-env(safe-area-inset-bottom))] w-86 max-w-[calc(100vw-1.75rem)] overflow-y-auto px-4.5 py-2"
    >
      <WorldRows />
    </PopoverContent>
  </Popover>
);
