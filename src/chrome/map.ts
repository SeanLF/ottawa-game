import { Map as Chart, Marker, type MapLibreEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { World } from "../chrome";
import { input } from "../controls";
import { northOffset, toLngLat, toLocal } from "../frame";
import { dress, quiet, styleUrl } from "./look";
import { photoStreets } from "./photos";
import { type Landmark, landmarks, type Plan, spotOn, viewOf } from "./places";
import type { Travel } from "./travel";
import { type MapSize, see, show } from "./view";

export const sized = "w-(--w) h-(--h) data-[map=small]:[--w:196px] data-[map=small]:[--h:132px] data-[map=near]:[--w:312px] data-[map=near]:[--h:220px] data-[map=large]:[--w:min(880px,var(--wide))] data-[map=large]:[--h:min(620px,calc(var(--tall)-60px-var(--foot)-var(--under)))] max-sm:data-[map=small]:[--w:124px] max-sm:data-[map=small]:[--h:104px] max-sm:data-[map=near]:[--w:200px] max-sm:data-[map=near]:[--h:160px]";
const rank: Record<MapSize, number> = { small: 0, near: 1, large: 2 }, SHRINK = 240;
const cone = () => {
  const half = Math.atan(Math.tan(34 * Math.PI / 180) * innerWidth / innerHeight), x = Math.sin(half) * 44, y = -Math.cos(half) * 44;
  return `M0 0L${-x} ${y}A44 44 0 0 1 ${x} ${y}Z`;
};
export const miniMap = (world: World, travel: Travel) => {
  const { me } = world, element = document.createElement("div"), pin = document.createElement("div");
  element.className = `${sized} chart absolute! top-1/2 left-1/2 -translate-1/2`;
  element.dataset.map = "small";
  pin.className = "pin";
  pin.innerHTML = '<svg viewBox="-48 -48 96 96" aria-hidden="true"><defs><radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="44"><stop offset=".15" stop-color="#1a7bf2" stop-opacity=".55"/><stop offset="1" stop-color="#1a7bf2" stop-opacity="0"/></radialGradient></defs><path fill="url(#beam)"/><circle r="7"/></svg>';
  const beam = pin.querySelector("path"), aimBeam = () => beam?.setAttribute("d", cone());
  aimBeam();
  addEventListener("resize", aimBeam);

  const map = new Chart({ container: element, style: styleUrl, transformStyle: quiet, center: toLngLat(me.x, me.y), zoom: 14.8, minZoom: 11, maxZoom: 18, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, scrollZoom: { around: "center" } });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  const mark = new Marker({ element: pin, rotationAlignment: "map", subpixelPositioning: true }).setLngLat(toLngLat(me.x, me.y)).addTo(map), photos = photoStreets(map, world.paints);

  let inside = false, dragging = false, shrink = 0, hover = 0, mode: "follow" | "hold" | "arrive" = "follow";
  const resize = (next: MapSize) => {
    const grows = rank[next] > rank[see("map")];
    clearTimeout(shrink);
    show("map", next);
    input.layer("map", next === "large");
    if (grows) element.dataset.map = next;
    else shrink = window.setTimeout(() => { element.dataset.map = see("map"); }, SHRINK);
  };
  const watch = (next: typeof mode) => {
    mode = next;
    show("held", mode === "hold");
    if (mode === "hold") map.scrollZoom.enable();
    else map.scrollZoom.enable({ around: "center" });
  };
  const home = () => { map.easeTo({ center: toLngLat(me.x, me.y), duration: 350 }); watch("arrive"); };
  const settle = () => { clearTimeout(hover); hover = window.setTimeout(() => { if (!inside && !dragging && see("map") === "near") resize("small"); }, 260); };
  const large = (big: boolean) => { if (big) resize("large"); else { resize(inside ? "near" : "small"); if (mode === "hold") home(); } };

  const enter = (e: { pointerType: string }) => { if (e.pointerType !== "mouse") return; inside = true; clearTimeout(hover); hover = window.setTimeout(() => { if (inside && see("map") === "small") resize("near"); }, 90); };
  const leave = (e: { pointerType: string }) => { if (e.pointerType === "mouse") { inside = false; settle(); } };
  input.heard(() => { if (input.device() === "pad" && see("map") === "near") { inside = false; resize("small"); } });
  const toggle = () => large(see("map") !== "large");
  map.on("dragstart", () => { dragging = true; watch("hold"); });
  map.on("movestart", (e: MapLibreEvent) => { if (e.originalEvent instanceof KeyboardEvent && e.originalEvent.key.startsWith("Arrow")) watch("hold"); });
  map.on("dragend", () => { dragging = false; settle(); });
  const visit = (plan: Plan, land?: boolean) => {
    const p = travel.to(plan, land);
    map.easeTo({ center: toLngLat(p.x, p.y), duration: 700 });
    watch("arrive");
    if (see("map") === "large") { inside = false; resize("small"); }
  };
  map.on("click", (e) => {
    if (see("map") === "small" && matchMedia("(hover: none)").matches) { resize("large"); return; }
    const [x, y] = toLocal(e.lngLat.lng, e.lngLat.lat), side = toLocal(...map.unproject([e.point.x + 14, e.point.y]).toArray());
    const reach = Math.hypot(side[0] - x, side[1] - y), named = map.getLayer("landmarks") && map.queryRenderedFeatures(e.point, { layers: ["landmarks"] })[0], mark = marks.find((m) => m.name === named?.properties.name);
    visit(mark ? viewOf(world, mark) : spotOn(world, photos.near(x, y, reach) ?? { x, y }));
  });

  let ready = false, worn: boolean | null = null, px = me.x, py = me.y, pl = NaN;
  const colour = () => { if (ready && worn !== !!me.dream) dress(map, worn = !!me.dream); };
  let marks: Landmark[] = [];
  map.on("style.load", async () => {
    marks = await landmarks;
    map.addSource("landmarks", { type: "geojson", data: { type: "FeatureCollection", features: marks.map((m) => ({ type: "Feature", properties: { name: m.name }, geometry: { type: "Point", coordinates: toLngLat(m.mx, m.my) } })) } });
    map.addLayer({ id: "landmarks", type: "symbol", source: "landmarks", minzoom: 14.2, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 11, "text-max-width": 8, "text-padding": 6 }, paint: { "text-halo-width": 1.4 } });
    ready = true;
    colour();
  });
  input.on("map", toggle);
  input.on("home", () => { if (mode === "hold") home(); });
  input.on("closer", () => map.zoomIn());
  input.on("wider", () => map.zoomOut());
  input.on("choose", () => {
    const c = map.getCenter(), [x, y] = toLocal(c.lng, c.lat);
    visit(spotOn(world, photos.near(x, y, 25) ?? { x, y }));
  });
  const step = (dt: number) => {
    const [ax, ay] = input.stick("pan");
    if (ax || ay) { watch("hold"); map.panBy([ax * 620 * dt, -ay * 620 * dt], { animate: false }); }
    if (pl !== me.look) { pl = me.look; mark.setRotation(90 - (me.look + northOffset) * 180 / Math.PI); }
    const at = toLngLat(me.x, me.y);
    if (px !== me.x || py !== me.y) { px = me.x; py = me.y; mark.setLngLat(at); }
    if (mode === "arrive" && !map.isMoving() && !world.tour()) watch("follow");
    if (mode !== "follow" || map.isZooming()) return;
    const c = map.getCenter(), p = map.project(at), q = map.project(c);
    if (Math.hypot(p.x - q.x, p.y - q.y) > 0.4) map.jumpTo({ center: at });
  };
  const tick = () => { photos.draw(); colour(); };
  return { map, element, step, tick, visit, home, toggle, enter, leave, close: () => { if (see("map") === "large") large(false); } };
};
export type MiniMap = ReturnType<typeof miniMap>;
