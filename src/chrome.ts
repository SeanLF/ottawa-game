import "./chrome.css";
import { northOffset } from "./frame";
import { miniMap } from "./chrome/map";
import { need } from "./chrome/need";
import type { Paints } from "./chrome/photos";
import { type Deck, deckName, english, type Road } from "./chrome/places";
import { travel } from "./chrome/travel";

export interface Me { x: number; y: number; look: number; tilt: number; lift: number; dream: number }
export interface World {
  me: Me; still: boolean;
  tiles: Map<string, { i: number; j: number }>; busy: Map<string, unknown>; paints: Paints; decks: Deck[];
  go(x: number, y: number, land?: boolean): void; clearSpot(x: number, y: number): [number, number]; turn(): void;
  tour(): { x: number; y: number } | null; speed(): number; street(): string; roads(): Road[];
}
const winds = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];
export const chrome = (world: World) => {
  const { me } = world, trips = travel(world), chart = miniMap(world, trips);
  const ui = need<HTMLElement>("#ui"), where = need<HTMLElement>("#where"), pace = need<HTMLElement>("#pace"), north = need<HTMLButtonElement>("#north"), needle = need<SVGElement>("#north svg"), hint = need<HTMLElement>("#hint");
  const looks = [...document.querySelectorAll<HTMLButtonElement>("#when button")];
  for (const b of looks) b.onclick = () => { if (Number(b.value) !== me.dream) world.turn(); };
  north.onclick = () => trips.turnTo(Math.PI / 2 - northOffset);

  ui.addEventListener("click", (e) => { if (e.detail && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); });
  ui.addEventListener("keydown", (e) => { if (/^(Space|Enter|Arrow\w+|Equal|Minus)$/.test(e.code)) e.stopPropagation(); });
  addEventListener("keydown", (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "KeyM") chart.toggle();
    if (e.code === "Escape") chart.close();
  });

  const start = { x: me.x, y: me.y, look: me.look };
  hint.hidden = localStorage.getItem("hint") === "seen";
  const learn = () => {
    if (hint.hidden || (Math.hypot(me.x - start.x, me.y - start.y) < 1 && Math.abs(me.look - start.look) < 0.1)) return;
    hint.hidden = true;
    localStorage.setItem("hint", "seen");
  };
  const say = (e: Element, text: string) => { if (e.textContent !== text) e.textContent = text; };
  let before = performance.now(), turned = NaN;
  const loop = (now: number) => {
    trips.step(Math.min(0.05, (now - before) / 1000));
    before = now;
    chart.step();
    if (turned !== me.look) {
      turned = me.look;
      const bearing = 90 - (me.look + northOffset) * 180 / Math.PI;
      needle.style.transform = `rotate(${-bearing}deg)`;
      const wind = winds[((Math.round(bearing / 45) % 8) + 8) % 8];
      if (north.title !== `Looking ${wind.toLowerCase()}. Click to look north.`) north.title = north.ariaLabel = `Looking ${wind.toLowerCase()}. Click to look north.`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const tick = () => {
    chart.tick();
    learn();
    for (const b of looks) b.ariaPressed = String(Number(b.value) === me.dream);
    const fast = world.speed();
    say(where, deckName(world.decks, me) || english(world.street()));
    say(pace, fast > 8 ? `${Math.round(fast * 3.6)} km/h` : "");
  };
  return { tick, map: chart.map };
};
