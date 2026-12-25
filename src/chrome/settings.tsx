import type { Spec } from "@json-render/core";
import { createStoreAdapter } from "@json-render/core/store-utils";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { type RefObject, useEffect, useRef } from "react";
import { z } from "zod";
import { input } from "../controls";
import { sunAt } from "../light";
import { rows } from "../player/move.ts";
import { shape, type State, world as record } from "../world";
import { register } from "../games/register";
import { catalog } from "./catalog";
import { change, type Field, fieldsOf } from "./fields.ts";
import { registry } from "./parts";
import { push, rest } from "./split.ts";
import { Popover, PopoverContent } from "./ui/popover";
import { see, show, useFrame, useView } from "./view";

const clockwork = ["/month", "/hour"], words = { "/style": "Ottawa", "/hour": "Time", "/camera": "View", "/ride": "Travel", ...Object.fromEntries(Object.entries(rows).map(([id, { label }]) => [`/ride/${id}`, label])), "/game/none": "Off", ...Object.fromEntries(Object.entries(register).map(([id, { says }]) => [`/game/${id}`, says])) }, schema = z.toJSONSchema(shape, { io: "input" });
const held = (f: Field) => clockwork.includes(f.path) ? { $state: "/now" } : null;
const control = (f: Field) => {
  const bound = { $bindState: f.path };
  if (f.kind === "choice") return { type: "ToggleGroup", props: { items: f.options, type: "single", value: bound } };
  if (f.kind === "toggle") return { type: "Switch", props: { label: f.says, name: f.path, checked: bound, checks: null, validateOn: null } };
  return { type: "Slider", props: { label: f.says, min: f.low, max: f.high, step: f.step, value: bound, day: f.path === "/hour" ? { $computed: "daylight", args: { month: { $state: "/month" } } } : null, months: f.path === "/month", disabled: held(f) } };
};
const panel = (other: State["style"]) => {
  const fields = fieldsOf(schema, words, [`/layers/${other}`]), rows = Object.entries(Object.groupBy(fields, (f) => f.kind === "toggle" ? f.path.slice(0, f.path.lastIndexOf("/")) : f.path));
  const spec: Spec = { root: "fields", elements: {
    fields: { type: "Stack", props: { direction: "vertical", gap: "none", align: "stretch", justify: null, className: null }, children: rows.map(([path]) => path) },
    ...Object.fromEntries(rows.flatMap(([path, inside = []]) => inside[0].path === path ? [] : [[path, { type: "Grid", props: { columns: 2, gap: "sm", className: null }, children: [...inside.map((f) => f.path), ...(path ? [] : ["weather"])] }]])),
    weather: { type: "Weather", props: {}, children: [] },
    ...Object.fromEntries(fields.flatMap((f) => [[f.path, { type: "Field", props: { says: f.says, path: f.path, disabled: held(f) }, children: [`${f.path} control`] }], [`${f.path} control`, { ...control(f), children: [] }]])),
  } };
  const told = catalog.validate(spec);
  if (!told.success) throw new Error(`the settings do not fit the catalog: ${told.error?.message ?? "unknown"}`);
  return { fields, spec };
};
const today = panel("solarpunk"), solarpunk = panel("today");
const functions = { daylight: ({ month }: Record<string, unknown>) => {
  const up = Array.from({ length: 97 }, (_, k) => k / 4).filter((h) => sunAt(Number(month), h).altitude > 0);
  return [up[0] ?? 0, up[up.length - 1] ?? 0];
} };
const store = createStoreAdapter({ getSnapshot: record.get, setSnapshot: (next) => record.set(next as State), subscribe: record.on });

const Rows = () => {
  const held = useRef(rest), { fields, spec } = useView("dream") ? solarpunk : today;
  useEffect(() => { if (!fields.some((f) => f.path === see("row"))) show("row", fields[0].path); }, [fields]);
  useFrame((dt) => {
    const [next, way] = push(held.current, input.stick("adjust"), dt), at = fields.findIndex((f) => f.path === see("row"));
    held.current = next;
    if (!way || at < 0) return;
    if (way[1]) show("row", fields[Math.max(0, Math.min(fields.length - 1, at - way[1]))].path);
    else if (way[0] && !(record.get().now && clockwork.includes(fields[at].path))) store.set(fields[at].path, change(fields[at], store.get(fields[at].path), way[0]));
  });
  return <div className="aims"><i className="halo" /><JSONUIProvider registry={registry} store={store} functions={functions}><Renderer spec={spec} registry={registry} /></JSONUIProvider></div>;
};
export const Settings = ({ button, close }: { button: RefObject<HTMLButtonElement | null>; close: () => void }) => (
  <Popover modal open={useView("sheet") === "world"} onOpenChange={(open) => { if (!open) close(); }}>
    <PopoverContent anchor={button} align="end" sideOffset={8} initialFocus={false} aria-label="World" className="max-h-(--available-height) w-86 max-w-[calc(100vw-28px)] overflow-y-auto px-4.5 py-2">
      <Rows />
    </PopoverContent>
  </Popover>
);
