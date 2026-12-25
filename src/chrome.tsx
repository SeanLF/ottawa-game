import "./chrome.css";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { input } from "./controls";
import { me, still } from "./core";
import type { Deck } from "./decks";
import type { Inside } from "./inside";
import type { Sign } from "./signs";
import { northOffset } from "./frame";
import { light } from "./light";
import { skies } from "./skies";
import { creditAt, works } from "./works";
import { world as record } from "./world";
import { lesson } from "./chrome/lesson";
import { miniMap } from "./chrome/map";
import { type Deeds, Overlay } from "./chrome/overlay";
import { away, deckName, english, type Landmark, landmarks, type Road } from "./chrome/places";
import { travel } from "./chrome/travel";
import { veil } from "./chrome/veil";
import { copy } from "./chrome/parts";
import { happen } from "./happens.ts";
import { addressOf } from "./shell/link.ts";
import { tell } from "./shell/tell";
import { live, say, see, show, store } from "./chrome/view";

export interface Me { x: number; y: number; look: number; tilt: number; lift: number; dream: number; indoors: number | null }
export interface World {
  me: Me; still: boolean;
  tiles: Map<string, { i: number; j: number; signs: readonly Sign[] }>; busy: Map<string, unknown>; decks: Deck[];
  go(x: number, y: number, land?: boolean, more?: { face?: number; tilt?: number }): void; clearSpot(x: number, y: number): [number, number]; solid(x: number, y: number): unknown; turn(): void;
  tour(): { x: number; y: number; rush?: unknown } | null; speed(): number; street(): string; roads(): Road[]; shown(): boolean; share(): number;
  there(x: number, y: number): boolean; mall(): Pick<Inside, "plan" | "nearest" | "outside" | "ready"> | null; enter(x: number, y: number, level: number): void;
}
const world: World = { me, still, tiles: new Map(), busy: new Map(), decks: [], go: (x, y) => { Object.assign(me, { x, y }); }, clearSpot: (x, y) => [x, y], solid: () => false, turn: () => { me.dream = me.dream ? 0 : 1; }, tour: () => null, speed: () => 0, street: () => "", there: () => false, roads: () => [], shown: () => false, share: () => 0, mall: () => null, enter: () => {} };
let marks: Landmark[] = [], attached = false;
landmarks.then((l) => { marks = l; });
const place = () => {
  const named = deckName(world.decks, me) || english(world.street());
  if (named) return named;
  const [near] = marks.map((m) => ({ m, far: away(me, { x: m.mx, y: m.my }) - m.r })).sort((a, b) => a.far - b.far);
  return near && near.far < 90 ? near.m.name : "";
};
const tick = () => {
  const here = place(), fast = world.speed();
  show("share", world.share());
  const open = world.shown(), { dataset } = document.documentElement;
  if (see("ready") !== open) {
    show("ready", open);
    input.layer("cover", !open);
    if (open) Object.assign(dataset, { open: "", ready: "" }); else delete dataset.open;
  }
  if (!see("named") && (here || see("ready"))) show("named", true);
  show("place", here);
  const { month, hour } = record.get();
  show("night", light(month, hour, 0).night > 0.5);
  say("work", creditAt(works, me.x, me.y));
  say("pace", fast > 8 ? `${Math.round(fast * 3.6)} km/h` : "");
};
const failed = new Set<string>(), MAP = 6000;
const attempt = (part: string, job: () => void) => {
  try { job(); } catch (e) { if (!failed.has(part)) { failed.add(part); reportError(e); } }
};
export const mount = () => {
  const trips = travel(world), chart = miniMap(world, trips), root = document.querySelector("#ui"), style = document.documentElement.style;
  if (!root) throw new Error("no #ui");
  const guide = lesson(world);
  const deeds: Deeds = { sheet: (name) => { show("sheet", name); input.layer("sheet", name === "help"); input.layer("world", name === "world"); input.layer("feats", name === "feats"); }, tell: () => { deeds.sheet("none"); tell.open(); }, link: () => { deeds.sheet("none"); const { month, hour, camera } = record.get(); copy(`${location.origin}/?${addressOf({ ...me, indoors: me.indoors ?? null }, { dream: me.dream > 0.5, month, hour, camera: camera === "photo" ? "eyes" : camera })}`, "Link copied"); happen("linked"); }, north: () => trips.turnTo(Math.PI / 2 - northOffset), lesson: { ...guide, start: () => { deeds.sheet("none"); guide.start(); } } };
  input.on("swap", () => world.turn());
  for (const name of ["help", "world"] as const) input.on(name, () => deeds.sheet(see("sheet") === name ? "none" : name));
  input.on("close", () => { if (see("sheet") !== "none") deeds.sheet("none"); else if (see("finding")) { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); } else if (see("map") === "large" || !guide.skip()) chart.close(); });
  input.on("tell", deeds.tell);
  input.on("link", deeds.link);
  input.on("feats", () => deeds.sheet("feats"));
  input.on("guide", deeds.lesson.start);
  show("dream", me.dream);

  let covered = "";
  const cover = () => {
    const { month, hour } = record.get(), air = skies(), mark = `${month} ${hour} ${air.snow} ${air.cloud} ${me.tilt.toFixed(3)}`;
    if (mark === covered) return;
    covered = mark;
    const { line, dark, paint } = veil(light(month, hour, air.snow), me.tilt, air);
    style.setProperty("--veil", paint);
    style.setProperty("--horizon", `${line}%`);
    style.setProperty("--veil-ink", dark ? "#fff" : "#1d1d1f");
  };
  cover();
  input.layer("cover", true);
  if (!still) addEventListener("pagehide", () => { cover(); localStorage.setItem("veil", ["--veil", "--horizon", "--veil-ink"].map((n) => `${n}: ${style.getPropertyValue(n)}`).join("; ")); });
  let before = performance.now(), gone = false;
  addEventListener("pagehide", () => { gone = true; attempt("leaving", chart.end); });
  const loop = (now: number) => {
    if (gone) return;
    const dt = Math.min(0.05, (now - before) / 1000), needle = live.get("needle"), turned = `rotate(${(me.look + northOffset) * 180 / Math.PI - 90}deg)`;
    before = now;
    requestAnimationFrame(loop);
    if (!attached) attempt("controls", () => input.read(still));
    if (!see("ready")) attempt("veil", cover);
    show("dream", me.dream);
    attempt("trips", () => trips.step(dt));
    attempt("map", () => chart.step(dt));
    attempt("guide", () => guide.step(dt));
    if (needle && needle.style.transform !== turned) needle.style.transform = turned;
  };
  flushSync(() => createRoot(root).render(<Overlay world={world} chart={chart} deeds={deeds} />));
  requestAnimationFrame(loop);
  const from = performance.now(), wait = () => { if (see("broken") || attached || performance.now() - from > MAP) chart.begin(); else setTimeout(wait, 100); };
  wait();
};
export const chrome = (real: World) => {
  Object.assign(world, real);
  attached = true;
  return { tick, broken: () => show("broken", true) };
};
