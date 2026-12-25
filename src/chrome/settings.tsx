import type { Spec, StateStore } from "@json-render/core";
import { createStoreAdapter } from "@json-render/core/store-utils";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { type RefObject, useEffect, useRef } from "react";
import { z } from "zod";
import { input } from "../controls";
import { sunAt } from "../light";
import { owned, rows } from "../player/move.ts";
import { waiting as unmet } from "../rides/needs.ts";
import { skies } from "../skies";
import { shape, type State, world as record } from "../world";
import { ease, type Ease, shape as easing } from "./ease.ts";
import { register } from "../games/register";
import { catalog } from "./catalog";
import { aim, change, type Field, fieldsOf, groupsOf, rowsOf, type Waits } from "./fields.ts";
import { registry } from "./parts";
import { push, rest } from "./split.ts";
import { Popover, PopoverContent } from "./ui/popover";
import { see, show, useFrame, useView } from "./view";

const clockwork = ["/month", "/hour"], words = { "/style": "Ottawa", "/hour": "Time", "/camera": "View", "/ride": "Travel", "/mounties": "Mounties", "/vibration": "Controller vibration", ...Object.fromEntries(Object.entries(rows).map(([id, { label }]) => [`/ride/${id}`, label])), "/game/none": "Off", ...Object.fromEntries(Object.entries(register).map(([id, { says }]) => [`/game/${id}`, says])) }, schema = z.toJSONSchema(shape, { io: "input" });
const eased = { "/colours": "Colour vision", "/colours/protan": "Weak red", "/colours/deutan": "Weak green", "/colours/tritan": "Weak blue" };
const menus = ["/ride", "/game"], shares = ["/size"], starts = ["/now", "/layers", "/camera", "/vibration"], bare = ["/style"], symbols: Record<string, string> = { transit: "tram.fill", cars: "car.fill", bikes: "bicycle", people: "figure.walk" };
const winter = Object.entries<{ label: string; needs?: readonly string[] }>(rows).filter(([, { needs }]) => needs?.join() === "snow").map(([id]) => id);
const waits = (): Waits => unmet(rows, skies().snow), waiting = (f: Field): Waits => f.path === "/ride" ? waits() : {};
const held = (f: Field) => clockwork.includes(f.path) ? { $state: "/now" } : null;
const control = (f: Field) => {
  const bound = { $bindState: f.path };
  if (menus.includes(f.path) && f.kind === "choice") return { type: "Menu", props: { label: f.says, items: f.options.filter((o) => f.path !== "/ride" || owned(o.value)), value: bound, waits: f.path === "/ride" ? { $computed: "waits", args: { month: { $state: "/month" }, now: { $state: "/now" } } } : null, apart: f.path === "/ride" ? winter : [] } };
  if (f.kind === "choice") return { type: "ToggleGroup", props: { items: f.options, type: "single", value: bound } };
  if (f.kind === "toggle") return { type: "Switch", props: { label: f.says, name: f.path, checked: bound, checks: null, validateOn: null } };
  return { type: "Slider", props: { label: f.says, min: f.low, max: f.high, step: f.step, value: bound, day: f.path === "/hour" ? { $computed: "daylight", args: { month: { $state: "/month" } } } : null, months: f.path === "/month", disabled: held(f), percent: shares.includes(f.path) } };
};
interface Page { rows: Field[][]; spec: Spec }
const pageOf = (fields: Field[]): Page => {
  const rows = rowsOf(fields), groups = groupsOf(rows, starts), pills = (row: Field[]) => row[0].path.startsWith("/layers/"), name = (row: Field[]) => pills(row) ? "show" : row[0].path;
  const spec: Spec = { root: "fields", elements: {
    fields: { type: "Stack", props: { direction: "vertical", gap: "none", align: "stretch", justify: null, className: null }, children: groups.map((_, n) => `group ${n}`) },
    ...Object.fromEntries(groups.map((group, n) => [`group ${n}`, { type: "Group", props: {}, children: group.map(name) }])),
    ...Object.fromEntries(rows.filter(pills).flatMap((row) => [[name(row), { type: "Pills", props: { says: "Show" }, children: row.map((f) => f.path) }], ...row.map((f) => [f.path, { type: "Pill", props: { says: f.says, path: f.path, symbol: symbols[f.path.slice(f.path.lastIndexOf("/") + 1)], checked: { $bindState: f.path } }, children: [] }])])),
    ...Object.fromEntries(rows.filter((row) => !pills(row)).flat().flatMap((f) => [[f.path, { type: "Field", props: { says: f.says, path: f.path, disabled: held(f), bare: bare.includes(f.path) }, children: [`${f.path} control`, ...(f.path === "/now" ? ["weather"] : [])] }], [`${f.path} control`, { ...control(f), children: [] }]])),
    weather: { type: "Weather", props: {}, children: [] },
  } };
  const told = catalog.validate(spec);
  if (!told.success) throw new Error(`the settings do not fit the catalog: ${told.error?.message ?? "unknown"}`);
  return { rows, spec };
};
const panel = (other: State["style"]) => pageOf(fieldsOf(schema, words, [`/layers/${other}`, "/fly"]));
const today = panel("solarpunk"), solarpunk = panel("today"), comfort = pageOf(fieldsOf(z.toJSONSchema(easing, { io: "input" }), eased));
const functions = { daylight: ({ month }: Record<string, unknown>) => {
  const up = Array.from({ length: 97 }, (_, k) => k / 4).filter((h) => sunAt(Number(month), h).altitude > 0);
  return [up[0] ?? 0, up[up.length - 1] ?? 0];
}, waits };
const store = createStoreAdapter({ getSnapshot: record.get, setSnapshot: (next) => record.set(next as State), subscribe: record.on });
const comforts = createStoreAdapter({ getSnapshot: ease.get, setSnapshot: (next) => ease.set(next as Ease), subscribe: ease.on });

const Rows = ({ page: { rows, spec }, store }: { page: Page; store: StateStore }) => {
  const held = useRef(rest);
  useEffect(() => {
    show("row", aim(rows, see("row"), [0, 0]));
    input.on("pick", () => { const f = rows.flat().find((one) => one.path === see("row")); if (f?.kind === "toggle") store.set(f.path, !store.get(f.path)); });
  }, [rows, store]);
  useFrame((dt) => {
    const [next, way] = push(held.current, input.stick("adjust"), dt), row = rows.find((r) => r.some((f) => f.path === see("row")));
    held.current = next;
    if (!way || !row) return;
    if (way[1] || row.length > 1) return show("row", aim(rows, see("row"), way));
    if (way[0] && !(record.get().now && clockwork.includes(row[0].path))) store.set(row[0].path, change(row[0], store.get(row[0].path), way[0], waiting(row[0])));
  });
  return <div className="aims"><i className="halo" /><JSONUIProvider registry={registry} store={store} functions={functions}><Renderer spec={spec} registry={registry} /></JSONUIProvider></div>;
};
export const WorldRows = () => <Rows page={useView("dream") ? solarpunk : today} store={store} />;
export const EaseRows = () => <Rows page={comfort} store={comforts} />;
export const Settings = ({ button, close }: { button: RefObject<HTMLButtonElement | null>; close: () => void }) => (
  <Popover modal open={useView("sheet") === "world"} onOpenChange={(open) => { if (!open) close(); }}>
    <PopoverContent anchor={button} align="end" sideOffset={8} initialFocus={false} aria-label="World" className="max-h-(--available-height) w-86 max-w-[calc(100vw-1.75rem)] overflow-y-auto px-4.5 py-2">
      <WorldRows />
    </PopoverContent>
  </Popover>
);
