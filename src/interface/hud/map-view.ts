import { Map as Chart, type LngLat, type MapLibreEvent, Marker, setWorkerCount, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { toLngLat, toLocal } from "../../base/core/map-frame.ts";
import { past } from "../../base/core/old-city-check.ts";
import { see, show } from "../../base/core/ui-store.ts";
import { lighter } from "../../base/quality/full-screen-map.ts";
import { phone, phoneMax, spare, tablet } from "../../base/quality/settings.ts";
import { covers } from "../../place/buildings/interiors/drawing.ts";
import { missing } from "../../place/buildings/old-town/surviving-buildings.ts";
import type { World } from "../browser-page/hud-mount.tsx";
import { floors } from "./floors.ts";
import { then } from "./historic-map.ts";
import { markLayer, marksOf } from "./landmark-layer.ts";
import { following } from "./map-follow.ts";
import type { PinLook, Seen } from "./map-interface.ts";
import { dress, type Laid, type Look, lookOf, PLAIN, quiet, stages, styleUrl } from "./map-style.ts";
import { inRoom, type Landmark, landmarks, onPlan, type Plan, spotOn, viewOf } from "./places.ts";
import { roomNames } from "./roomnames.ts";

setWorkerUrl(workerUrl);
if (spare) setWorkerCount(tablet.workers);

export interface Hands {
  drag: (on: boolean) => void;
  visit: (plan: Plan) => void;
  grow: () => void;
}
export const chart = (
  world: World,
  element: HTMLElement,
  pin: HTMLElement,
  hands: Hands,
  { into = element, from }: { into?: HTMLElement; from?: Seen } = {},
) => {
  const { me } = world,
    later: Laid[][] = [];
  const map = new Chart({
    container: into,
    style: styleUrl,
    transformStyle: (_, next) => {
      const whole = quiet(next);
      later.push(...stages(whole.layers));
      return { ...whole, layers: (later.shift() ?? []).map(({ layer }) => layer) };
    },
    center: from?.center ?? toLngLat(me.x, me.y),
    zoom: from?.zoom ?? 15.4,
    minZoom: 11,
    maxZoom: 20,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    scrollZoom: { around: "center" },
    ...lighter(phone, phoneMax.chart, devicePixelRatio),
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  pin.style.zIndex = "1";
  const mark = new Marker({ element: pin, rotationAlignment: "map", subpixelPositioning: true })
      .setLngLat(toLngLat(me.x, me.y))
      .addTo(map),
    make = (look: PinLook): Marker => new Marker(look);
  const whole: (() => void)[] = [
    () => {
      element.dataset.drawn = "";
    },
  ];
  if (!from) map.once("load", whole[0]);
  for (const end of ["load", "error"] as const) map.once(end, () => show("drawn", true));

  const rooms = floors(
    map,
    world,
    mark,
    (x, y) => {
      map.easeTo({ center: toLngLat(x, y), duration: 350 });
      follower.watch("hold");
    },
    from,
  );
  let names: ReturnType<typeof roomNames> | null = null;
  const follower = following({
    map,
    world,
    pin: make,
    mark,
    rooms,
    from,
    free: (held) => {
      if (held) map.scrollZoom.enable();
      else map.scrollZoom.enable({ around: "center" });
    },
    ready: (dt, follows) => {
      colour();
      if (!ready) return;
      rooms.step(dt, follows);
      names?.step(rooms.plan()?.name ?? null, rooms.level(), see("map") === "large");
    },
  });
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
    follower.watch("hold");
  });
  map.on("movestart", (e: MapLibreEvent) => {
    if (e.originalEvent instanceof KeyboardEvent && e.originalEvent.key.startsWith("Arrow")) follower.watch("hold");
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
    gone = false,
    worn: Look | null = null;
  const dark = matchMedia("(prefers-color-scheme: dark)");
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
      if (gone) return;
      for (const { layer, before } of stage) map.addLayer(layer, before);
      if (shade() !== PLAIN) dress(map, shade());
    }
  };
  const loaded = async (): Promise<void> => {
    [marks] = await Promise.all([landmarks, lay()]);
    if (gone || map.getSource("landmarks")) return;
    map.addSource(
      "landmarks",
      marksOf(
        marks.map((m) => ({ ...m, then: !missing(m) })),
        toLngLat,
      ),
    );
    map.addLayer(markLayer);
    names = roomNames(map, new Set(marks.map((m) => m.name)));
    ready = true;
    colour();
    if (from)
      map.once("idle", () => {
        for (const told of whole) told();
      });
  };
  map.on("style.load", () => {
    void loaded();
  });
  if (world.still) Object.assign(element, { map });
  return {
    ...follower,
    closer: () => map.zoomIn(),
    wider: () => map.zoomOut(),
    choose: () => choose(map.getCenter()),
    now: () => ({ center: map.getCenter(), zoom: map.getZoom() }),
    drawn: (told: () => void) => {
      whole.push(told);
    },
    end: () => {
      gone = true;
      names?.end();
      map.remove();
      if (world.still) Reflect.deleteProperty(element, "map");
      delete element.dataset.drawn;
    },
  };
};
