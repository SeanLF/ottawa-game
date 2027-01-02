import flows from "../../life/traffic/flow.json" with { type: "json" };
import { allowed } from "../../play/character/age-limits.ts";
import { cityOf, versionOf } from "../city-styles/city.ts";
import { climate, monthOf, type Season } from "./calendar.ts";
import { me } from "./runtime-globals.ts";
import { gameOf, restored, type State, shape } from "./world-state-schema.ts";

export { type State, shape };

const KEY = "world",
  ears = new Set<(now: State, old: State) => void>(),
  url = new URLSearchParams(location.search);
const saved = (): unknown => {
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return "season" in was && !("month" in was) ? { ...was, month: monthOf[was.season as Season] } : was;
  } catch {
    return {};
  }
};
const first = () =>
  restored(url.has("still") ? {} : { ...(saved() as object), game: sessionStorage.getItem("game") }, {
    ...(url.has("hour") && { hour: Number(url.get("hour")) }),
    ...(url.has("season") && { month: monthOf[url.get("season") as Season] }),
    ...(url.has("month") && { month: Number(url.get("month")) }),
    ...((url.has("hour") || url.has("month")) && { now: false }),
    ...(url.has("weather") && { weather: url.get("weather") }),
    ...(url.has("now") && { now: true }),
    ...(url.has("dream") && { style: url.get("dream") === "1" ? "solarpunk" : "today" }),
    ...(url.get("nordic") === "1" && { style: "nordic" }),
    ...(url.has("style") && { style: url.get("style") }),
    ...(!url.has("hour") &&
      versionOf(url.get("style") as State["style"])?.hour !== undefined && {
        hour: versionOf(url.get("style") as State["style"])?.hour,
        now: false,
      }),
    ...(url.has("game") && { game: url.get("game") }),
    ...(url.has("ride") && { ride: url.get("ride") }),
    ...(url.has("fly") && { fly: url.get("fly") }),
    ...(url.has("camera") && { camera: url.get("camera") }),
  });
let state: State = allowed(first()),
  cityClock: Pick<State, "hour" | "now"> | null = null;
export const world = {
  get: () => state,
  set: (more: Partial<State>) => {
    const old = state,
      next = shape.safeParse({ ...old, ...(("hour" in more || "month" in more) && { now: false }), ...more });
    if (!next.success) return;
    state = allowed(next.data);
    if (gameOf(state.game).clock === "own" && !cityClock) cityClock = { hour: old.hour, now: old.now };
    if (!url.has("still") && !url.has("items") && !url.has("corner")) {
      localStorage.setItem(KEY, JSON.stringify({ ...state, ...cityClock, game: undefined }));
      sessionStorage.setItem("game", gameOf(state.game).resumes ? state.game : "none");
    }
    if (gameOf(state.game).clock !== "own") cityClock = null;
    ears.forEach((f) => {
      f(state, old);
    });
  },
  on: (f: (now: State, old: State) => void) => {
    ears.add(f);
    return () => ears.delete(f);
  },
};
let whole: State["layers"]["today"] | null = null,
  bare = state.layers.today;
const railless = (today: State["layers"]["today"]): State["layers"]["today"] => {
  if (today !== whole) {
    whole = today;
    bare = { ...today, transit: false };
  }
  return bare;
};
export const layers = () =>
  me.dream ? state.layers.solarpunk : cityOf(state.style).engines ? state.layers.today : railless(state.layers.today);
export const flow = (who: keyof typeof flows.hours): number => {
  const row = flows.hours[who],
    h = state.hour % 24,
    k = Math.floor(h);
  return ((row[k] + (row[(k + 1) % 24] - row[k]) * (h - k)) / 100) * flows.seasons[who][climate(state.month).season];
};
