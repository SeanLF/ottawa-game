import "./hud-mount.css";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { SheetName } from "../../base/contracts/view.ts";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { northOffset } from "../../base/core/map-frame.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, still } from "../../base/core/runtime-globals.ts";
import { leads } from "../../base/core/toast-queue.ts";
import { say, see, show, store } from "../../base/core/ui-store.ts";
import { world as record } from "../../base/core/world-settings.ts";
import { creditAt, works } from "../../place/buildings/building-models/artwork-credits.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { Stand } from "../../place/buildings/interiors/rooms.ts";
import { missing } from "../../place/buildings/old-town/surviving-buildings.ts";
import type { NamedDeck } from "../../place/ground/bridges/bridge-decks.ts";
import { over, posted } from "../../place/street/street-life/speed-limits.ts";
import { tell } from "../app/feedback-form.ts";
import { addressOf } from "../app/share-links.ts";
import { up } from "../hud/credits.ts";
import { Keep } from "../hud/error-boundary.tsx";
import { lesson } from "../hud/lesson.ts";
import { miniMap } from "../hud/map.ts";
import { type Deeds, Overlay } from "../hud/overlay.tsx";
import { away, deckName, english, type Landmark, landmarks, lookingAt, type Road } from "../hud/places.ts";
import { travel } from "../hud/travel.ts";
import { copy } from "../hud/ui-registry.tsx";
import { live } from "../hud/view.ts";
import { firstCard } from "../hud/welcome-card.tsx";
import { cover } from "../loading-screen/index.ts";

interface Me {
  x: number;
  y: number;
  look: number;
  tilt: number;
  lift: number;
  dream: number;
  indoors: number | null;
}
export interface World {
  me: Me;
  still: boolean;
  tiles: Map<string, { i: number; j: number; signs: readonly Sign[]; silent: readonly Sign[] }>;
  busy: Map<string, unknown>;
  decks: NamedDeck[];
  go(x: number, y: number, land?: boolean, more?: { face?: number; tilt?: number }): void;
  clearSpot(x: number, y: number): [number, number];
  solid(x: number, y: number): unknown;
  turn(): void;
  tour(): { x: number; y: number; rush?: unknown } | null;
  speed(): number;
  limit(): number | null;
  street(): string;
  roads(): Road[];
  shown(): boolean;
  share(): number;
  there(x: number, y: number): boolean;
  mall(): Pick<Inside, "plan" | "nearest" | "outside" | "ready"> | null;
  house(): Pick<Inside, "plan"> | null;
  enter(x: number, y: number, level: number): void;
  arrive(to: Stand): void;
}
const world: World = {
  me,
  still,
  tiles: new Map(),
  busy: new Map(),
  decks: [],
  go: (x, y) => {
    Object.assign(me, { x, y });
  },
  clearSpot: (x, y) => [x, y],
  solid: () => false,
  turn: () => {
    me.dream = me.dream ? 0 : 1;
  },
  tour: () => null,
  speed: () => 0,
  limit: () => null,
  street: () => "",
  there: () => false,
  roads: () => [],
  shown: () => false,
  share: () => 0,
  mall: () => null,
  house: () => null,
  enter: () => {},
  arrive: () => {},
};
let marks: Landmark[] = [],
  attached = false,
  walked = false;
void landmarks.then((l) => {
  marks = l;
});
const gone = (m: Landmark): boolean => past() && missing(m);
const place = () => {
  const named = (past() ? "" : deckName(world.decks, me)) || english(world.street());
  if (named) return named;
  const [near] = marks
    .filter((m) => !gone(m))
    .map((m) => ({ m, far: away(me, { x: m.mx, y: m.my }) - m.r }))
    .sort((a, b) => a.far - b.far);
  return near && near.far < 90 ? near.m.name : "";
};
const tick = () => {
  const here = place(),
    fast = world.speed();
  cover.city(world.share(), here);
  const open = world.shown(),
    { dataset } = document.documentElement;
  if (see("ready") !== open) {
    show("ready", open);
    input.layer("cover", !open);
    if (open) {
      Object.assign(dataset, { open: "", ready: "" });
      cover.open();
    } else delete dataset.open;
  }
  if (!walked && open && !see("sizing")) {
    walked = true;
    performance.mark("walk");
  }
  if (!see("named") && (here || see("ready"))) show("named", true);
  show("place", here);
  say("work", see("game")?.leaves ? "" : creditAt(works, me.x, me.y, me.look, here));
  const kmh = Math.round(fast * 3.6),
    sign = posted(world.limit());
  store.update({ "/limit": sign, "/over": over(kmh, sign) });
  say("pace", sign || fast > 8 ? String(kmh) : "");
};
const failed = new Set<string>(),
  MAP = 6000;
const attempt = (part: string, job: () => void) => {
  try {
    job();
  } catch (e) {
    if (!failed.has(part)) {
      failed.add(part);
      reportError(e);
    }
  }
};
export const mount = () => {
  const trips = travel(world),
    chart = miniMap(world, trips),
    root = document.querySelector("#ui");
  if (!root) throw new Error("no #ui");
  const guide = lesson(world);
  const deeds: Deeds = {
    visit: (x, y) => {
      deeds.sheet("none");
      chart.visit(lookingAt(world, { x, y }), true);
    },
    open: ({ tab, id = "" }) => {
      deeds.sheet(tab);
      show("about", id);
    },
    sheet: (name) => {
      store.update({ "/sheet": name, "/about": "", "/page": "" });
      input.layer("sheet", name !== "none" && name !== "world");
      input.layer("world", name === "world");
    },
    tell: () => {
      deeds.sheet("none");
      tell.open();
    },
    link: () => {
      deeds.sheet("none");
      const { month, hour, camera } = record.get();
      copy(
        `${location.origin}/?${addressOf({ ...me, indoors: me.indoors ?? null }, { dream: me.dream > 0.5, month, hour, camera: camera === "photo" ? "eyes" : camera })}`,
        "Link copied",
      );
      happen("linked");
    },
    north: () => trips.turnTo(Math.PI / 2 - northOffset),
    lesson: {
      ...guide,
      start: () => {
        deeds.sheet("none");
        guide.start();
      },
    },
  };
  const listed = () => see("sheet") !== "none" && see("sheet") !== "world",
    opens = (tab: SheetName) => () => deeds.sheet(see("sheet") === tab ? "none" : tab);
  input.on("menu", () => {
    if (listed()) deeds.sheet("none");
    else deeds.open(leads() ?? { tab: "game" });
  });
  input.on("help", opens("help"));
  input.on("feats", opens("words"));
  input.on("world", () => (listed() ? opens("city") : opens("world"))());
  input.on("close", () => {
    if (see("page")) show("page", up(see("page")));
    else if (see("sheet") !== "none") deeds.sheet("none");
    else if (see("finding")) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (see("map") === "large") chart.close();
    else if (guide.skip()) return;
    else if (input.device() === "mouse") deeds.sheet("game");
    else if (input.device() === "pad") input.run("crouch");
  });
  input.on("tell", deeds.tell);
  input.on("link", deeds.link);
  input.on("guide", deeds.lesson.start);
  show("dream", me.dream);

  input.layer("cover", true);
  if (firstCard(still)) show("sizing", true);
  let before = performance.now(),
    gone = false;
  addEventListener("pagehide", () => {
    gone = true;
    attempt("leaving", chart.end);
  });
  const loop = (now: number) => {
    if (gone) return;
    const dt = Math.min(0.05, (now - before) / 1000),
      needle = live.get("needle"),
      turned = `rotate(${((me.look + northOffset) * 180) / Math.PI - 90}deg)`;
    before = now;
    requestAnimationFrame(loop);
    if (!attached) attempt("controls", () => input.read(still));
    show("dream", me.dream);
    attempt("trips", () => trips.step(dt));
    attempt("map", () => chart.step(dt));
    attempt("guide", () => guide.step(dt));
    if (needle && needle.style.transform !== turned) needle.style.transform = turned;
  };
  flushSync(() =>
    createRoot(root).render(
      <Keep>
        <Overlay world={world} chart={chart} deeds={deeds} />
      </Keep>,
    ),
  );
  requestAnimationFrame(loop);
  const from = performance.now(),
    wait = () => {
      if (see("broken") || attached || performance.now() - from > MAP) chart.begin();
      else setTimeout(wait, 100);
    };
  wait();
};
export const chrome = (real: World) => {
  Object.assign(world, real);
  attached = true;
  return {
    tick,
    broken: () => {
      show("broken", true);
      cover.broken();
    },
  };
};
