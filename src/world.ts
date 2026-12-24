import { z } from "zod";
import { me } from "./core";
import flows from "./flow.json";
import { seasons } from "./light";

const shown = z.object({ trams: z.boolean(), buses: z.boolean(), cars: z.boolean(), bikes: z.boolean(), people: z.boolean() });
export const shape = z.object({
  style: z.enum(["today", "solarpunk"]).default("today"), season: z.enum(seasons).default("summer"), hour: z.number().min(0).max(24).default(9.6),
  layers: z.object({ today: shown, solarpunk: shown }).default({ today: { trams: false, buses: true, cars: true, bikes: true, people: true }, solarpunk: { trams: true, buses: false, cars: false, bikes: true, people: true } }),
  camera: z.enum(["eyes", "shoulder", "photo"]).default("eyes"), ride: z.enum(["walk", "bike", "board"]).default("walk"),
});
export type State = z.infer<typeof shape>;
const KEY = "world", ears = new Set<(now: State, old: State) => void>(), url = new URLSearchParams(location.search);
const saved = (): unknown => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
const first = () => {
  const base = shape.safeParse(url.has("still") ? {} : saved()), from = base.success ? base.data : shape.parse({}), asked = shape.partial().safeParse({ ...(url.has("hour") && { hour: Number(url.get("hour")) }), ...(url.has("season") && { season: url.get("season") }), ...(url.has("dream") && { style: url.get("dream") === "1" ? "solarpunk" : "today" }) });
  return asked.success ? { ...from, ...asked.data } : from;
};
let state: State = first();
export const world = {
  get: () => state,
  set: (more: Partial<State>) => {
    const old = state, next = shape.safeParse({ ...old, ...more });
    if (!next.success) return;
    state = next.data;
    if (!url.has("still")) localStorage.setItem(KEY, JSON.stringify(state));
    ears.forEach((f) => { f(state, old); });
  },
  on: (f: (now: State, old: State) => void) => { ears.add(f); return () => ears.delete(f); },
};
export const layers = () => state.layers[me.dream ? "solarpunk" : "today"];
export const flow = (who: keyof typeof flows.hours): number => {
  const row = flows.hours[who], h = state.hour % 24, k = Math.floor(h);
  return (row[k] + (row[(k + 1) % 24] - row[k]) * (h - k)) / 100 * flows.seasons[who][state.season];
};
