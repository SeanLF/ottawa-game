import type { Deck } from "./decks";
import "./chrome.css";
import { northOffset } from "./frame";
import { controls, input, type Source } from "./controls";
import { button } from "./chrome/glyphs";
import { help } from "./chrome/help";
import { miniMap } from "./chrome/map";
import { need } from "./chrome/need";
import type { Paints } from "./chrome/photos";
import { away, deckName, english, type Landmark, landmarks, type Road } from "./chrome/places";
import { search } from "./chrome/search";
import { travel } from "./chrome/travel";

export interface Me { x: number; y: number; look: number; tilt: number; lift: number; dream: number }
export interface World {
  me: Me; still: boolean;
  tiles: Map<string, { i: number; j: number }>; busy: Map<string, unknown>; paints: Paints; decks: Deck[];
  go(x: number, y: number, land?: boolean): void; clearSpot(x: number, y: number): [number, number]; solid(x: number, y: number): unknown; turn(): void;
  tour(): { x: number; y: number } | null; speed(): number; street(): string; roads(): Road[];
}
const winds = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export const chrome = (world: World) => {
  const { me } = world, trips = travel(world), chart = miniMap(world, trips), sheet = help();
  const ui = need<HTMLElement>("#ui"), where = need<HTMLElement>("#where"), pace = need<HTMLElement>("#pace"), north = need<HTMLButtonElement>("#north"), needle = need<HTMLElement>("#north .sf"), hint = need<HTMLElement>("#hint");
  search(world, chart.visit);
  let marks: Landmark[] = [];
  landmarks.then((l) => { marks = l; });
  const looks = [...document.querySelectorAll<HTMLButtonElement>("#when button")];
  for (const b of looks) b.onclick = () => { if (Number(b.value) !== me.dream) world.turn(); };
  north.onclick = () => trips.turnTo(Math.PI / 2 - northOffset);
  input.on("swap", world.turn);
  input.on("close", () => { if (!sheet.close()) chart.close(); });

  ui.addEventListener("click", (e) => { if (e.detail && document.activeElement instanceof HTMLButtonElement && !document.activeElement.closest("dialog")) document.activeElement.blur(); });
  ui.addEventListener("keydown", (e) => { if (/^(Space|Enter|Arrow\w+|Equal|Minus)$/.test(e.code)) e.stopPropagation(); });

  const cues = [...document.querySelectorAll<HTMLElement>("[data-cue]")];
  const talk = (source: Source) => {
    const pad = source === "pad", finger = matchMedia("(hover: none)").matches;
    ui.dataset.source = source;
    for (const c of cues) { const [key] = controls.find((one) => one.action === c.dataset.cue)?.gamepad ?? []; c.replaceChildren(...(pad && key ? [button(key)] : [])); }
    hint.replaceChildren(...(pad ? [button("Gamepad_Left2D"), "Walk", button("Gamepad_Right2D"), "Look around"] : [`${finger ? "Tap" : "Click"} to go there. Drag to look around.`]));
  };
  input.heard(talk);
  talk(input.source);

  const start = { x: me.x, y: me.y, look: me.look };
  hint.hidden = localStorage.getItem("hint") === "seen";
  const learn = () => {
    if (hint.hidden || (away(me, start) < 1 && Math.abs(me.look - start.look) < 0.1)) return;
    hint.hidden = true;
    localStorage.setItem("hint", "seen");
  };
  const say = (e: Element, text: string) => { if (e.textContent !== text) e.textContent = text; };
  const place = () => {
    const named = deckName(world.decks, me) || english(world.street());
    if (named) return named;
    const [near] = marks.map((m) => ({ m, far: away(me, { x: m.mx, y: m.my }) - m.r })).sort((a, b) => a.far - b.far);
    return near && near.far < 90 ? near.m.name : "";
  };
  let before = performance.now(), turned = NaN;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    trips.step(dt);
    chart.step(dt);
    if (turned !== me.look) {
      turned = me.look;
      const bearing = 90 - (me.look + northOffset) * 180 / Math.PI, title = `Looking ${winds[((Math.round(bearing / 45) % 8) + 8) % 8]}. Click to look north.`;
      needle.style.transform = `rotate(${-bearing}deg)`;
      if (north.title !== title) north.title = north.ariaLabel = title;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const tick = () => {
    chart.tick();
    learn();
    for (const b of looks) b.ariaPressed = String(Number(b.value) === me.dream);
    const fast = world.speed();
    say(where, place());
    say(pace, fast > 8 ? `${Math.round(fast * 3.6)} km/h` : "");
  };
  return { tick, map: chart.map };
};
