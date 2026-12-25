import { z } from "zod";
import { me } from "./core";
import flows from "./flow.json";
import rides from "./player/rides.json";
import table from "./games/games.json";
import { climate, monthOf, type Season } from "./calendar";

const shown = z.object({ transit: z.boolean().default(true), cars: z.boolean(), bikes: z.boolean(), people: z.boolean() });
export const shape = z.object({
  style: z.enum(["today", "solarpunk"]).default("today"), now: z.boolean().default(false), month: z.number().min(1).max(12).multipleOf(1).default(7), hour: z.number().min(0).max(24).default(9.6),
  layers: z.object({ today: shown, solarpunk: shown }).default({ today: { transit: true, cars: true, bikes: true, people: true }, solarpunk: { transit: true, cars: false, bikes: true, people: true } }),
  camera: z.enum(["eyes", "shoulder", "photo"]).default("eyes"), ride: z.enum(Object.keys(rides) as (keyof typeof rides)[]).default("walk"),
  game: z.enum(["none", ...(Object.keys(table) as (keyof typeof table)[])]).default("none"),
});
export type State = z.infer<typeof shape>;
const KEY = "world", ears = new Set<(now: State, old: State) => void>(), url = new URLSearchParams(location.search);
const saved = (): unknown => { try { const was = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return "season" in was && !("month" in was) ? { ...was, month: monthOf[was.season as Season] } : was; } catch { return {}; } };
const first = () => {
  const base = shape.safeParse(url.has("still") ? {} : saved()), from = base.success ? base.data : shape.parse({}), asked = shape.partial().safeParse({ ...(url.has("hour") && { hour: Number(url.get("hour")) }), ...(url.has("season") && { month: monthOf[url.get("season") as Season] }), ...(url.has("month") && { month: Number(url.get("month")) }), ...((url.has("hour") || url.has("month")) && { now: false }), ...(url.has("now") && { now: true }), ...(url.has("camera") && { camera: url.get("camera") }), ...(url.has("dream") && { style: url.get("dream") === "1" ? "solarpunk" : "today" }), ...(url.has("game") && { game: url.get("game") }) });
  return asked.success ? { ...from, ...asked.data } : from;
};
let state: State = first();
export const world = {
  get: () => state,
  set: (more: Partial<State>) => {
    const old = state, next = shape.safeParse({ ...old, ...(("hour" in more || "month" in more) && { now: false }), ...more });
    if (!next.success) return;
    state = next.data;
    if (!url.has("still")) localStorage.setItem(KEY, JSON.stringify({ ...state, game: undefined }));
    ears.forEach((f) => { f(state, old); });
  },
  on: (f: (now: State, old: State) => void) => { ears.add(f); return () => ears.delete(f); },
};
export const layers = () => state.layers[me.dream ? "solarpunk" : "today"];
export const flow = (who: keyof typeof flows.hours): number => {
  const row = flows.hours[who], h = state.hour % 24, k = Math.floor(h);
  return (row[k] + (row[(k + 1) % 24] - row[k]) * (h - k)) / 100 * flows.seasons[who][climate(state.month).season];
};
