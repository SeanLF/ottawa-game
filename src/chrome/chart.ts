import { Map as Chart, Marker, setWorkerCount, setWorkerUrl, type LngLat, type MapLibreEvent } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { World } from "../page/chrome";
import { input } from "../core/controls";
import { spare, tablet } from "../detail/settings";
import { northOffset, toLngLat, toLocal } from "../core/frame";
import { covers } from "../inside/drawing";
import { missing } from "../old/stock";
import { past } from "../core/past";
import { beacons } from "./beacons";
import { floors } from "./floors";
import { dress, type Laid, type Look, lookOf, PLAIN, quiet, stages, styleUrl } from "./look";
import { reach } from "./reach";
import { inRoom, type Landmark, landmarks, onPlan, type Plan, type Spot, spotOn, viewOf } from "./places";
import { lights } from "./lights";
import { roomNames } from "./roomnames";
import { then } from "./then";
import { see, show } from "./view";

setWorkerUrl(workerUrl);
if (spare) setWorkerCount(tablet.workers);

const OPENS = 16;
export interface Hands {
  drag: (on: boolean) => void;
  visit: (plan: Plan) => void;
  grow: () => void;
}
export const chart = (world: World, element: HTMLElement, pin: HTMLElement, hands: Hands) => {
  const { me } = world,
    later: Laid[][] = [];
  const map = new Chart({
    container: element,
    style: styleUrl,
    transformStyle: (_, next) => {
      const whole = quiet(next);
      later.push(...stages(whole.layers));
      return { ...whole, layers: (later.shift() ?? []).map(({ layer }) => layer) };
    },
    center: toLngLat(me.x, me.y),
    zoom: 15.4,
    minZoom: 11,
    maxZoom: 20,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    scrollZoom: { around: "center" },
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  pin.style.zIndex = "1";
  const mark = new Marker({ element: pin, rotationAlignment: "map", subpixelPositioning: true })
      .setLngLat(toLngLat(me.x, me.y))
      .addTo(map),
    shine = beacons(map),
    far = reach();
  map.once("load", () => {
    element.dataset.drawn = "";
  });
  for (const end of ["load", "error"] as const) map.once(end, () => show("drawn", true));

  const dot = document.createElement("span");
  dot.className = "size-2.5 rounded-full bg-amber-400 ring-2 ring-white pointer-events-none";
  dot.hidden = true;
  const goose = new Marker({ element: dot }).setLngLat(toLngLat(me.x, me.y)).addTo(map);
  const rooms = floors(map, world, mark, (x, y) => {
    map.easeTo({ center: toLngLat(x, y), duration: 350 });
    watch("hold");
  });
  let mode: "follow" | "hold" | "arrive" = "follow",
    names: ReturnType<typeof roomNames> | null = null;
  const watch = (next: typeof mode) => {
    mode = next;
    show("held", mode === "hold");
    if (mode === "hold") map.scrollZoom.enable();
    else map.scrollZoom.enable({ around: "center" });
  };
  const home = () => {
    map.easeTo({ center: toLngLat(me.x, me.y), duration: 350 });
    rooms.mine();
    watch("arrive");
  };
  const back = () => {
    if (mode === "hold") home();
  };
  /** The small map is close, for the next corner. A whole screen is for finding the way, so it opens from farther up. */
  const wide = () => {
    if (map.getZoom() > OPENS) map.jumpTo({ zoom: OPENS });
  };
  const follow = (p: Spot) => {
    map.easeTo({ center: toLngLat(p.x, p.y), duration: 700 });
    watch("arrive");
  };
  const choose = (at: LngLat): void => {
    const [x, y] = toLocal(at.lng, at.lat),
      named =
        !rooms.open() &&
        map.getLayer("landmarks") &&
        map.queryRenderedFeatures(map.project(at), { layers: ["landmarks"] })[0],
      one = named && marks.find((m) => m.name === named.properties.name),
      room = one ? names?.called(one.name) : names?.at(map.project(at)),
      plan = rooms.plan();
    if (room) hands.visit(inRoom(world, room));
    else if (one) hands.visit(viewOf(world, one));
    else
      hands.visit(
        (plan && covers(plan, x, y) && onPlan(world, plan, { x, y }, rooms.level())) ||
          spotOn(world, { x, y }, rooms.level()),
      );
  };
  map.on("dragstart", () => {
    hands.drag(true);
    watch("hold");
  });
  map.on("movestart", (e: MapLibreEvent) => {
    if (e.originalEvent instanceof KeyboardEvent && e.originalEvent.key.startsWith("Arrow")) watch("hold");
  });
  map.on("dragend", () => hands.drag(false));
  map.on("click", (e) => {
    if (see("map") === "small" && matchMedia("(hover: none)").matches) {
      hands.grow();
      return;
    }
    choose(e.lngLat);
  });

  let ready = false,
    worn: Look | null = null,
    px = me.x,
    py = me.y,
    pl = NaN;
  const dark = matchMedia("(prefers-color-scheme: dark)");
  /** The map is part of the panels around it and not of the city: it is dark when they are, whatever the time in the game. */
  const shade = () => lookOf(!!me.dream, dark.matches, past()),
    colour = () => {
      const next = shade();
      if (!ready || worn === next) return;
      if (past() && !map.getSource("then-street")) {
        void then(map).then(() => {
          worn = null;
        });
        worn = next;
        return;
      }
      dress(map, (worn = next));
      element.dataset.look = next;
      rooms.dress(next);
      if (map.getLayer("landmarks")) map.setFilter("landmarks", past() ? ["==", ["get", "then"], true] : null);
    };
  let marks: Landmark[] = [];
  const lay = async () => {
    for (const stage of later.splice(0)) {
      await map.once("idle");
      for (const { layer, before } of stage) map.addLayer(layer, before);
      if (shade() !== PLAIN) dress(map, shade());
    }
  };
  const loaded = async (): Promise<void> => {
    [marks] = await Promise.all([landmarks, lay()]);
    if (map.getSource("landmarks")) return;
    map.addSource("landmarks", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: marks.map((m) => ({
          type: "Feature",
          properties: { name: m.name, then: !missing(m) },
          geometry: { type: "Point", coordinates: toLngLat(m.mx, m.my) },
        })),
      },
    });
    map.addLayer({
      id: "landmarks",
      type: "symbol",
      source: "landmarks",
      minzoom: 14.2,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Bold"],
        "text-size": 11,
        "text-max-width": 8,
        "text-padding": 6,
      },
      paint: { "text-halo-width": 1.4 },
    });
    names = roomNames(map, new Set(marks.map((m) => m.name)));
    ready = true;
    colour();
  };
  map.on("style.load", () => {
    void loaded();
  });
  input.on("home", back);
  input.on("closer", () => map.zoomIn());
  input.on("wider", () => map.zoomOut());
  input.on("choose", () => {
    choose(map.getCenter());
  });
  if (world.still) Object.assign(element, { map });
  /** The small map follows him 20 times a second: each move draws the whole map again. */
  const BEAT = 0.048;
  let late = 0;
  const step = (dt: number) => {
    colour();
    shine();
    if (ready) {
      rooms.step(dt, mode === "follow");
      names?.step(rooms.plan()?.name ?? null, rooms.level(), see("map") === "large");
    }
    const bird = see("game")?.dot;
    dot.hidden = !bird || (rooms.open() && rooms.level() !== bird.level);
    if (bird && !dot.hidden) goose.setLngLat(toLngLat(bird.x, bird.y));
    const [ax, ay] = input.stick("pan");
    const [, near] = input.stick("zoom");
    if (near) map.jumpTo({ zoom: map.getZoom() + near * 2.4 * dt });
    if (ax || ay) {
      watch("hold");
      map.panBy([ax * 620 * dt, -ay * 620 * dt], { animate: false });
    }
    late += dt;
    if (late < BEAT && mode === "follow" && !map.isMoving() && !rooms.open() && see("map") !== "large") return;
    dt = late;
    late = 0;
    if (pl !== me.look) {
      pl = me.look;
      mark.setRotation(90 - ((me.look + northOffset) * 180) / Math.PI);
    }
    const at = toLngLat(me.x, me.y);
    if (px !== me.x || py !== me.y) {
      px = me.x;
      py = me.y;
      mark.setLngLat(at);
    }
    if (mode === "arrive" && !map.isMoving() && !world.tour()) watch("follow");
    if (mode !== "follow" || map.isZooming()) return;
    if (see("map") === "small" && !rooms.open() && !map.isMoving()) {
      const zoom = far.step(dt, me.x, me.y, map.getZoom(), lights.close);
      if (zoom !== null) {
        map.jumpTo({ center: at, zoom });
        return;
      }
    } else far.rest();
    const c = map.getCenter(),
      p = map.project(at),
      q = map.project(c);
    if (Math.hypot(p.x - q.x, p.y - q.y) > 0.4) map.jumpTo({ center: at });
  };
  return { step, home, back, follow, wide, end: () => map.remove() };
};
