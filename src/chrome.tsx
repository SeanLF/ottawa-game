import "./chrome.css";
import { createRoot } from "react-dom/client";
import type { Deck } from "./decks";
import { northOffset } from "./frame";
import { input } from "./controls";
import { lesson } from "./chrome/lesson";
import { miniMap } from "./chrome/map";
import { type Deeds, Overlay } from "./chrome/overlay";
import { away, deckName, english, type Landmark, landmarks, type Road } from "./chrome/places";
import { travel } from "./chrome/travel";
import { live, say, see, show } from "./chrome/view";

export interface Me { x: number; y: number; look: number; tilt: number; lift: number; dream: number }
export interface World {
  me: Me; still: boolean;
  tiles: Map<string, { i: number; j: number }>; busy: Map<string, unknown>; decks: Deck[];
  go(x: number, y: number, land?: boolean): void; clearSpot(x: number, y: number): [number, number]; solid(x: number, y: number): unknown; turn(): void;
  tour(): { x: number; y: number } | null; speed(): number; street(): string; roads(): Road[];
}
export const chrome = (world: World) => {
  const { me } = world, trips = travel(world), chart = miniMap(world, trips), root = document.querySelector("#ui");
  if (!root) throw new Error("no #ui");
  const guide = lesson(world);
  const deeds: Deeds = { sheet: (name) => { show("sheet", name); input.layer("sheet", name === "help"); input.layer("world", name === "world"); }, north: () => trips.turnTo(Math.PI / 2 - northOffset), lesson: { ...guide, start: () => { deeds.sheet("none"); guide.start(); } } };
  let marks: Landmark[] = [];
  landmarks.then((l) => { marks = l; });
  input.on("swap", world.turn);
  for (const name of ["help", "world"] as const) input.on(name, () => deeds.sheet(see("sheet") === name ? "none" : name));
  input.on("close", () => { if (see("sheet") !== "none") deeds.sheet("none"); else if (see("finding")) { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); } else if (see("map") === "large" || !guide.skip()) chart.close(); });
  input.on("guide", deeds.lesson.start);
  show("dream", me.dream);
  createRoot(root).render(<Overlay world={world} chart={chart} deeds={deeds} />);

  const place = () => {
    const named = deckName(world.decks, me) || english(world.street());
    if (named) return named;
    const [near] = marks.map((m) => ({ m, far: away(me, { x: m.mx, y: m.my }) - m.r })).sort((a, b) => a.far - b.far);
    return near && near.far < 90 ? near.m.name : "";
  };
  let before = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - before) / 1000), needle = live.get("needle"), turned = `rotate(${(me.look + northOffset) * 180 / Math.PI - 90}deg)`;
    before = now;
    trips.step(dt);
    chart.step(dt);
    guide.step(dt);
    if (needle && needle.style.transform !== turned) needle.style.transform = turned;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const tick = () => {
    chart.tick();
    show("dream", me.dream);
    show("place", place());
    const fast = world.speed();
    say("pace", fast > 8 ? `${Math.round(fast * 3.6)} km/h` : "");
  };
  return { tick, map: chart.map };
};
